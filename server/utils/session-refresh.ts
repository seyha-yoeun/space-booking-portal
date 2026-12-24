/**
 * Refresh tokens are single use: the API rotates them, refuses a rotated one,
 * and revokes ALL the user's sessions when a rotated token comes back more
 * than 10 s later. A page that fires several requests with an expired access
 * token must therefore refresh exactly once. Refreshes are deduplicated per
 * refresh token (in this process): concurrent callers share the in-flight
 * promise, and the outcome is kept for 15 s so late requests that still carry
 * the old cookie reuse the new session instead of presenting the rotated token.
 *
 * Per process only: with several BFF instances, route a browser to one
 * instance (sticky sessions) or move this map to a shared store.
 */
import type { AuthSessionResponse } from '#shared/types/api'
import type { BffEvent } from './session-cookies'
import { upstream } from './upstream'
import type { UpstreamResponse } from './upstream'

export type RefreshOutcome
  = | { ok: true, session: AuthSessionResponse, res: UpstreamResponse }
  /** `definitive`: the API refused the token (sign in again). Otherwise transient (429, 5xx, network). */
    | { ok: false, definitive: boolean, res: UpstreamResponse }

const REUSE_MS = 15_000
/** Keyed by the presented refresh token; entries live at most 15 s after settling. */
const recent = new Map<string, { outcome: Promise<RefreshOutcome>, until: number }>()

function isSession(data: unknown): data is AuthSessionResponse {
  const d = data as Partial<AuthSessionResponse> | null
  return !!d && typeof d.accessToken === 'string' && typeof d.refreshToken === 'string' && !!d.user
}

async function doRefresh(event: BffEvent, refreshToken: string): Promise<RefreshOutcome> {
  const res = await upstream(event, { method: 'POST', path: '/auth/refresh-token', body: { refreshToken } })
  if (import.meta.dev) console.info(`[bff] upstream refresh → ${res.status}`)
  if (res.status >= 200 && res.status < 300 && isSession(res.data)) return { ok: true, session: res.data, res }
  return { ok: false, definitive: res.status === 400 || res.status === 401 || res.status === 403, res }
}

export function refreshSession(event: BffEvent, refreshToken: string): Promise<RefreshOutcome> {
  const now = Date.now()
  for (const [k, v] of recent) if (v.until <= now) recent.delete(k)

  const key = refreshToken
  const hit = recent.get(key)
  if (hit) return hit.outcome

  const entry = { outcome: doRefresh(event, refreshToken), until: Number.POSITIVE_INFINITY }
  recent.set(key, entry)
  entry.outcome.then((o) => {
    // A transient failure did not rotate the token: let the next request retry.
    if (!o.ok && !o.definitive) recent.delete(key)
    else entry.until = Date.now() + REUSE_MS
  }, () => recent.delete(key))
  return entry.outcome
}
