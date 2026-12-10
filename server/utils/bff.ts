/**
 * Shared pieces of the BFF routes (server/routes/api/v1): reading the JSON
 * body, calling the API with the session from the cookies (pre-emptive and
 * reactive refresh), and relaying the answer to the browser.
 */
import type { ApiErrorBody } from '#shared/types/api'
import { accessTokenTtl, clearSessionCookies, readSessionCookies, setSessionCookies } from './session-cookies'
import type { BffEvent } from './session-cookies'
import { refreshSession } from './session-refresh'
import type { RefreshOutcome } from './session-refresh'
import { upstream } from './upstream'
import type { UpstreamRequest, UpstreamResponse } from './upstream'

/**
 * Tells the client its session is gone, so it can reset its state:
 * `expired` (refresh failed or the token was refused: go to /login?redirect=)
 * or `revoked` (the request itself ended the session: account closed,
 * password changed, this device signed out).
 */
export const SESSION_ENDED_HEADER = 'x-session-ended'
/** Refresh this long before the access token expires. */
const REFRESH_MARGIN_SECONDS = 30
const RELAYED_HEADERS = ['content-type', 'x-request-id'] as const

/** An error answered in Nest's shape (`{ statusCode, message, error }`). */
export class BffError extends Error {
  constructor(readonly statusCode: number, readonly body: ApiErrorBody) {
    super(Array.isArray(body.message) ? body.message.join('; ') : body.message)
  }
}

/** defineEventHandler for BFF routes: no caching, and BffError answered in Nest's shape. */
export function defineBffHandler(handler: (event: BffEvent) => Promise<unknown>) {
  return defineEventHandler(async (event) => {
    setResponseHeader(event, 'cache-control', 'no-store')
    try {
      return await handler(event)
    }
    catch (e) {
      if (!(e instanceof BffError)) throw e
      setResponseStatus(event, e.statusCode)
      return e.body
    }
  })
}

/** The request's JSON body, or undefined when there is none. */
export async function readJsonBody(event: BffEvent): Promise<unknown> {
  const raw = await readRawBody(event, 'utf8')
  if (!raw?.trim()) return undefined
  try {
    return JSON.parse(raw)
  }
  catch {
    throw new BffError(400, { statusCode: 400, message: 'The request body is not valid JSON', error: 'Bad Request' })
  }
}

/**
 * A 401 from the API's AuthGuard (no token, or an expired / invalid one), as
 * opposed to a 401 that is the answer itself ("Current password is
 * incorrect", "Invalid or expired OTP"): only the former means "signed out".
 */
export function isSessionRejection(res: UpstreamResponse): boolean {
  const body = res.data as Partial<ApiErrorBody> | null
  return res.status === 401 && (body?.message === 'Unauthorized' || body?.message === 'No token provided')
}

export interface SessionCallResult {
  res: UpstreamResponse
  /** The access token the final call used (to tell which session it acted on). */
  accessToken?: string
}

/**
 * Calls the API as the signed-in browser:
 * 1. Pre-emptive refresh when the access token is missing or expires within 30 s.
 * 2. Reactive refresh when the API still answers a session 401: refresh once, retry once.
 * 3. New tokens go back as cookies; when the session cannot be renewed the
 *    cookies are cleared and the answer is marked `x-session-ended: expired`.
 */
export async function callWithSession(event: BffEvent, req: UpstreamRequest): Promise<SessionCallResult> {
  const cookies = readSessionCookies(event)
  let accessToken = cookies.accessToken
  const refreshToken = cookies.refreshToken
  let refreshed: RefreshOutcome | undefined

  const renew = async (): Promise<RefreshOutcome> => {
    const outcome = await refreshSession(event, refreshToken!)
    if (outcome.ok) setSessionCookies(event, outcome.session)
    accessToken = outcome.ok ? outcome.session.accessToken : outcome.definitive ? undefined : accessToken
    return outcome
  }
  const send = () => upstream(event, {
    ...req,
    headers: { ...req.headers, authorization: accessToken ? `Bearer ${accessToken}` : undefined },
  })

  if (refreshToken && accessTokenTtl(accessToken) <= REFRESH_MARGIN_SECONDS) refreshed = await renew()
  let res = await send()
  if (isSessionRejection(res) && refreshToken && !refreshed) {
    refreshed = await renew()
    if (refreshed.ok) res = await send()
  }

  if (isSessionRejection(res)) {
    // The refresh could not be tried (rate limit, API down): say that, rather
    // than signing the user out.
    if (refreshed && !refreshed.ok && !refreshed.definitive) return { res: refreshed.res, accessToken }
    clearSessionCookies(event)
    setResponseHeader(event, SESSION_ENDED_HEADER, 'expired')
  }
  else if (refreshed && !refreshed.ok && refreshed.definitive) {
    // A public route answered fine, but the session behind the cookies is gone.
    clearSessionCookies(event)
    setResponseHeader(event, SESSION_ENDED_HEADER, 'expired')
  }
  return { res, accessToken }
}

/** Sends the API's answer to the browser: status, body and the safe headers only (never Set-Cookie). */
export function relay(event: BffEvent, res: UpstreamResponse, data: unknown = res.data) {
  setResponseStatus(event, res.status)
  for (const name of RELAYED_HEADERS) {
    const value = res.headers.get(name)
    if (value) setResponseHeader(event, name, value)
  }
  const retryAfter = retryAfterOf(res.headers)
  if (retryAfter !== null) setResponseHeader(event, 'retry-after', retryAfter)
  if (res.status === 204 || data === null || data === undefined) {
    return sendNoContent(event, res.status)
  }
  return data
}

/**
 * Seconds to wait after a 429. @nestjs/throttler v6 names the header after the
 * throttler (`Retry-After-ip`, `Retry-After-account`); the browser gets one
 * plain `Retry-After` with the longest wait.
 */
function retryAfterOf(headers: Headers): number | null {
  let longest: number | null = null
  for (const [name, value] of headers) {
    if (!/^retry-after(-.+)?$/i.test(name)) continue
    const seconds = Number.parseInt(value, 10)
    if (Number.isFinite(seconds) && (longest === null || seconds > longest)) longest = seconds
  }
  return longest
}

export const isSuccess = (status: number) => status >= 200 && status < 300
