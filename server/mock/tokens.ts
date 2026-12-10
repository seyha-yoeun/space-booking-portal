/**
 * Sessions the way src/auth/services/auth.service.ts issues them: a 15-minute
 * JWT-shaped access token `{ sub, role, sid, exp }` and an opaque refresh token
 * that is single use. Rotating revokes it; presenting a rotated token again
 * fails, and more than 10 s after the rotation it revokes every session of the
 * user (REFRESH_REUSE_GRACE_MS). The signature is fake: nothing outside the
 * mock verifies these tokens, and the BFF only reads `exp`.
 */
import { createHash, randomBytes } from 'node:crypto'
import type { AuthSessionResponse, AuthUserResponse, UserRole } from '#shared/types/api'
import { DAY } from '#shared/utils/time'
import { db, nowIso, uid } from './db'
import { fail } from './http'
import type { UserRow } from './schema'

export const ACCESS_TTL_SECONDS = 15 * 60
const REFRESH_TTL_MS = 30 * DAY
const REUSE_GRACE_MS = 10_000
const ISSUER = 'space-booking-api'
const SIGNATURE = 'mock-signature-not-verifiable'

export interface AccessClaims { sub: string, role: UserRole, sid: string, iat: number, exp: number, iss: string, aud: string }
export interface SessionMeta { ip: string | null, userAgent: string | null }

const b64url = (s: string) => Buffer.from(s).toString('base64url')
const hash = (token: string) => createHash('sha256').update(token).digest('hex')

export function toAuthUser(u: UserRow): AuthUserResponse {
  return { id: u.id, email: u.email, name: u.name, role: u.role, emailVerifiedAt: u.emailVerifiedAt }
}

/** Verified, active, not closed and not waiting for admin approval (canHoldSession). */
export function canHoldSession(u: UserRow): boolean {
  return !!u.emailVerifiedAt && u.isActive && !u.deletedAt && u.adminRequestStatus !== 'PENDING'
}

export function issueSession(u: UserRow, meta: SessionMeta): { session: AuthSessionResponse, sessionId: string } {
  const sessionId = uid()
  const iat = Math.floor(Date.now() / 1000)
  const claims: AccessClaims = { sub: u.id, role: u.role, sid: sessionId, iat, exp: iat + ACCESS_TTL_SECONDS, iss: ISSUER, aud: ISSUER }
  const accessToken = [b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), b64url(JSON.stringify(claims)), b64url(SIGNATURE)].join('.')
  const refreshToken = randomBytes(36).toString('base64url')
  db.sessions.push({
    id: sessionId, userId: u.id, tokenHash: hash(refreshToken), userAgent: meta.userAgent?.slice(0, 255) || null, ip: meta.ip,
    createdAt: nowIso(), expiresAt: new Date(Date.now() + REFRESH_TTL_MS).toISOString(), revokedAt: null, replacedById: null,
  })
  return { session: { accessToken, refreshToken, user: toAuthUser(u) }, sessionId }
}

/** AuthGuard: claims of a well-formed, unexpired token from this mock, else null. */
export function verifyAccessToken(token: string): AccessClaims | null {
  const [, payload, signature] = token.split('.')
  if (!payload || signature !== b64url(SIGNATURE)) return null
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString()) as AccessClaims
    if (claims.iss !== ISSUER || claims.aud !== ISSUER || claims.exp * 1000 <= Date.now()) return null
    return claims
  }
  catch {
    return null
  }
}

export function revokeAllSessions(userId: string): number {
  let n = 0
  for (const s of db.sessions) {
    if (s.userId === userId && !s.revokedAt) {
      s.revokedAt = nowIso()
      n++
    }
  }
  return n
}

/** POST /auth/refresh-token: rotate, or 401 (and revoke everything on a late replay). */
export function rotateRefreshToken(refreshToken: string, meta: SessionMeta): AuthSessionResponse {
  const tokenHash = hash(refreshToken)
  const row = db.sessions.find(s => s.tokenHash === tokenHash)
  const live = row && !row.revokedAt && new Date(row.expiresAt).getTime() > Date.now()
  if (!row || !live) {
    const rotatedAt = row?.revokedAt ? new Date(row.revokedAt).getTime() : Date.now()
    if (row?.replacedById && Date.now() - rotatedAt > REUSE_GRACE_MS) {
      const revoked = revokeAllSessions(row.userId)
      console.warn(`[mock] Refresh token reuse detected: user=${row.userId} revokedSessions=${revoked}`)
    }
    fail(401, 'Invalid refresh token')
  }
  const user = db.users.find(u => u.id === row.userId)
  if (!user || !canHoldSession(user)) fail(401, 'Invalid refresh token')
  row.revokedAt = nowIso()
  const next = issueSession(user, meta)
  row.replacedById = next.sessionId
  return next.session
}

/** POST /auth/logout: revokes the caller's own refresh token; someone else's is left alone. */
export function revokeRefreshToken(userId: string, refreshToken: string): void {
  const row = db.sessions.find(s => s.tokenHash === hash(refreshToken) && s.userId === userId && !s.revokedAt)
  if (row) row.revokedAt = nowIso()
}

/** Live sessions of a user, newest first (SessionsService.list). */
export function liveSessions(userId: string) {
  const now = Date.now()
  return db.sessions
    .filter(s => s.userId === userId && !s.revokedAt && new Date(s.expiresAt).getTime() > now)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
