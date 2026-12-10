/**
 * The one way the BFF talks to space-booking-api. Every route calls
 * `upstream()`; nothing above this function knows whether the answer comes
 * from the real API (`live`) or from the in-process development mock
 * (`mock`, server/mock). Both return `{ status, data, headers }` and never
 * throw for HTTP errors: callers relay the status and Nest's error body.
 */
import type { ApiErrorBody } from '#shared/types/api'
import type { BffEvent } from './session-cookies'

export interface UpstreamRequest {
  method: string
  /** Path after /api/v1, starting with '/'. */
  path: string
  query?: Record<string, unknown>
  body?: unknown
  /** Extra request headers (lower-case names), e.g. `authorization`. */
  headers?: Record<string, string | undefined>
}

export interface UpstreamResponse<T = unknown> {
  status: number
  /** Parsed JSON, Nest's error body for errors, null for empty responses. */
  data: T
  headers: Headers
}

/** Browser headers worth passing on. Never Cookie: tokens travel as Authorization only. */
const FORWARDED_HEADERS = ['user-agent', 'accept-language', 'idempotency-key', 'x-request-id'] as const
const TIMEOUT_MS = 15_000

// Loaded only in mock mode, so the live code path never evaluates (or seeds) it.
let mockModule: Promise<typeof import('../mock')> | undefined
const loadMock = () => (mockModule ??= import('../mock'))

/** Seeds the mock at server start in mock mode (server/plugins/upstream.ts); no-op when live. */
export function preloadUpstream() {
  if (useRuntimeConfig().apiMode === 'mock') void loadMock()
}

export async function upstream<T = unknown>(event: BffEvent, req: UpstreamRequest): Promise<UpstreamResponse<T>> {
  const config = useRuntimeConfig(event)
  const method = req.method.toUpperCase()
  const headers = forwardedHeaders(event, req.headers)

  if (config.apiMode === 'mock') {
    const { handleMockRequest } = await loadMock()
    const res = await handleMockRequest({ method, path: req.path, query: req.query ?? {}, body: req.body, headers })
    return res as UpstreamResponse<T>
  }

  try {
    const res = await $fetch.raw(`${String(config.apiBaseUrl).replace(/\/+$/, '')}/api/v1${req.path}`, {
      method: method as 'GET',
      query: req.query,
      body: req.body as Record<string, unknown> | undefined,
      headers,
      ignoreResponseError: true,
      // Never follow redirects server-side (e.g. the social sign-in routes answer 302).
      redirect: 'manual',
      timeout: TIMEOUT_MS,
      retry: 0,
    })
    return { status: res.status, data: normalizeBody(res.status, res._data) as T, headers: res.headers }
  }
  catch (e) {
    // No response at all: the API is down, unreachable or too slow.
    const timedOut = e instanceof Error && /timeout|aborted/i.test(`${e.name} ${e.message}`)
    const status = timedOut ? 504 : 502
    console.error(`[bff] ${method} ${req.path} failed: ${e instanceof Error ? e.message : String(e)}`)
    const body: ApiErrorBody = { statusCode: status, message: 'The booking service did not answer.', error: timedOut ? 'Gateway Timeout' : 'Bad Gateway' }
    return { status, data: body as T, headers: new Headers({ 'content-type': 'application/json; charset=utf-8' }) }
  }
}

function forwardedHeaders(event: BffEvent, extra: UpstreamRequest['headers'] = {}): Record<string, string> {
  const out: Record<string, string> = { accept: 'application/json' }
  for (const name of FORWARDED_HEADERS) {
    const value = getRequestHeader(event, name)
    if (value) out[name] = value
  }
  // Append the address this server sees, like any proxy. The backend uses it
  // for sessions and rate limits once it trusts the proxy (docs/ARCHITECTURE.md).
  const remote = getRequestIP(event)
  const chain = getRequestHeader(event, 'x-forwarded-for')
  if (remote || chain) out['x-forwarded-for'] = [chain, remote].filter(Boolean).join(', ')
  for (const [name, value] of Object.entries(extra)) {
    if (value !== undefined) out[name.toLowerCase()] = value
  }
  return out
}

/** Non-JSON error bodies (a gateway's HTML page) become Nest's shape. */
function normalizeBody(status: number, data: unknown): unknown {
  if (status === 204 || data === undefined || data === '') return null
  if (status >= 400 && (typeof data !== 'object' || data === null)) {
    return { statusCode: status, message: status >= 500 ? 'The booking service had a problem.' : 'Request failed', error: 'Error' } satisfies ApiErrorBody
  }
  return data
}
