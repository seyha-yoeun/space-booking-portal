/**
 * The browser's session lives in two httpOnly cookies, so tokens are never
 * readable by JavaScript:
 *   sb_at  access token (JWT, 15 min)  SameSite=Lax     Path=/      Max-Age from the token's exp
 *   sb_rt  refresh token (opaque)      SameSite=Strict  Path=/api   Max-Age 30 days
 * Both are Secure unless runtimeConfig.cookieSecure is false (plain-http dev).
 * The refresh cookie is Strict and scoped to /api: it only ever travels with
 * same-site calls to the BFF, never with page loads or cross-site requests.
 */
import type { AuthSessionResponse } from '#shared/types/api'

/** The event type of Nitro's h3 (never import from 'h3' directly: see docs/ARCHITECTURE.md). */
export type BffEvent = InstanceType<typeof H3Event>

export const ACCESS_COOKIE = 'sb_at'
export const REFRESH_COOKIE = 'sb_rt'
/** REFRESH_TOKEN_TTL_MS in space-booking-api src/auth/services/auth.service.ts. */
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60

/** Claims the BFF reads from an access token. Decoded, never verified: the API verifies. */
export interface AccessTokenClaims { sub?: string, role?: string, sid?: string, exp?: number }

export function decodeAccessToken(token: string | undefined): AccessTokenClaims | null {
  const payload = token?.split('.')[1]
  if (!payload) return null
  try {
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=')
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(base64), c => c.charCodeAt(0))))
    return claims && typeof claims === 'object' ? claims as AccessTokenClaims : null
  }
  catch {
    return null
  }
}

/** Seconds until the access token expires (≤ 0 when expired or unreadable). */
export function accessTokenTtl(token: string | undefined): number {
  const exp = decodeAccessToken(token)?.exp
  return typeof exp === 'number' ? exp - Math.floor(Date.now() / 1000) : 0
}

export function readSessionCookies(event: BffEvent) {
  return { accessToken: getCookie(event, ACCESS_COOKIE), refreshToken: getCookie(event, REFRESH_COOKIE) }
}

function base(event: BffEvent) {
  return { httpOnly: true, secure: useRuntimeConfig(event).cookieSecure !== false }
}

export function setSessionCookies(event: BffEvent, session: Pick<AuthSessionResponse, 'accessToken' | 'refreshToken'>) {
  setCookie(event, ACCESS_COOKIE, session.accessToken, {
    ...base(event), sameSite: 'lax', path: '/', maxAge: Math.max(accessTokenTtl(session.accessToken), 1),
  })
  setCookie(event, REFRESH_COOKIE, session.refreshToken, {
    ...base(event), sameSite: 'strict', path: '/api', maxAge: REFRESH_TTL_SECONDS,
  })
}

export function clearSessionCookies(event: BffEvent) {
  deleteCookie(event, ACCESS_COOKIE, { ...base(event), sameSite: 'lax', path: '/' })
  deleteCookie(event, REFRESH_COOKIE, { ...base(event), sameSite: 'strict', path: '/api' })
}
