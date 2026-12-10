/**
 * The caller's own account: src/users/controllers/users.controller.ts
 * (USER and ADMIN; SUPER_ADMIN passes ADMIN routes), Telegram linking
 * (src/telegram, USER only) and the library member link
 * (src/integrations/library/controllers/library-my-link.controller.ts, USER only).
 */
import type {
  ActivityItem, BookingSummary, ChangeEmailDto, LibraryLinkResponse, MessageResponse, MyProfileResponse,
  NotificationResponse, PageResponse, SessionResponse, TelegramLinkResponse, TelegramStatusResponse, UpdateMyProfileDto,
} from '#shared/types/api'
import { randomBytes } from 'node:crypto'
import { MINUTE } from '#shared/utils/time'
import { cancelPendingFor, isSeatInUse } from '../bookings-core'
import { bookingSummary, db, findUser, linkedAccounts, nowIso, paginate, seatOfBooking, toNotification, userByEmail } from '../db'
import { fail, failBare } from '../http'
import type { Router } from '../router'
import type { UserRow } from '../schema'
import { liveSessions, revokeAllSessions } from '../tokens'
import { assertPassword, INVALID_OTP, MOCK_OTP } from './auth'
import {
  isEmail, isHttpsUrl, isNotEmpty, isString, length, lower, matches, maxLength, opt, PAGINATION, req, uuidParam, validate,
} from '../validate'
import type { Schema } from '../validate'

const NO_CONTROL_CHARS = /^\P{Cc}*$/u
const EMAIL_CHANGE_MESSAGE = 'If the address can be used, a confirmation code has been sent to it.'

/** UpdateMyProfileDto; AdminUpdateUserDto adds resetNoShowCount. */
export const PROFILE_FIELDS: Schema = {
  name: {
    checks: [isString, length(1, 100), matches(NO_CONTROL_CHARS, 'name must not contain control characters')],
    optional: true, transform: v => (typeof v === 'string' ? v.trim() : v),
  },
  avatarUrl: { checks: [isHttpsUrl, maxLength(500)], optional: true, nullable: true },
}

/** findOpen: the caller's account, 404 once closed. */
function openUser(id: string): UserRow {
  const u = findUser(id)
  if (!u || u.deletedAt) fail(404, 'User not found')
  return u
}

export function myProfile(u: UserRow): MyProfileResponse {
  return {
    id: u.id, email: u.email, name: u.name, role: u.role, emailVerifiedAt: u.emailVerifiedAt, avatarUrl: u.avatarUrl,
    noShowCount: u.noShowCount, pendingEmail: u.pendingEmail, hasPassword: !!u.password, googleLinked: u.googleLinked,
    linkedAccounts: linkedAccounts(u.id), createdAt: u.createdAt,
  }
}

/** Booking events by or about the user, newest first. */
export function activityOf(userId: string): ActivityItem[] {
  const mine = new Set(db.bookings.filter(b => b.userId === userId).map(b => b.id))
  return db.events
    .filter(e => mine.has(e.bookingId) || e.actorUserId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
    .map((e) => {
      const b = db.bookings.find(x => x.id === e.bookingId)!
      const seat = seatOfBooking(b)
      const place = db.places.find(p => p.id === seat.placeId)!
      return {
        id: e.id, bookingId: b.id, type: e.type,
        actor: e.actorSystem ? 'SYSTEM' : e.actorUserId === userId ? 'SELF' : 'OTHER_USER',
        ownBooking: b.userId === userId, placeName: place.name, seatLabel: seat.label, createdAt: e.createdAt,
      }
    })
}

/** Alert history, newest first. */
export function notificationsOf(userId: string, admin: boolean): NotificationResponse[] {
  return db.notifications.filter(n => n.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id))
    .map(n => toNotification(n, admin))
}

export function sessionsOf(userId: string, currentSessionId: string | null): SessionResponse[] {
  return liveSessions(userId).map(s => ({
    id: s.id, userAgent: s.userAgent, ip: s.ip, lastActiveAt: s.createdAt, expiresAt: s.expiresAt, current: s.id === currentSessionId,
  }))
}

/** Close an account: pending bookings cancelled, signed out everywhere; 409 while a seat is in use. */
export function closeAccount(u: UserRow, actorId: string) {
  if (db.bookings.some(b => b.userId === u.id && isSeatInUse(b.status))) fail(409, 'The account has a seat in use; check out before closing it')
  cancelPendingFor(b => b.userId === u.id, actorId)
  u.deletedAt = nowIso()
  u.pendingEmail = null
  revokeAllSessions(u.id)
}

export function registerMeRoutes(r: Router) {
  const me = ['USER', 'ADMIN'] as const

  r.get('/users/me', [...me], (ctx): MyProfileResponse => myProfile(openUser(ctx.auth.id)))

  r.patch('/users/me', [...me], (ctx): MyProfileResponse => {
    const u = openUser(ctx.auth.id)
    const dto = validate<UpdateMyProfileDto>(ctx.body, PROFILE_FIELDS)
    Object.assign(u, dto, { updatedAt: nowIso() })
    return myProfile(u)
  })

  r.delete('/users/me', [...me], (ctx) => {
    const u = openUser(ctx.auth.id)
    const dto = validate<{ password?: string }>(ctx.body, { password: opt(isString, maxLength(200)) })
    assertPassword(u.password, dto.password)
    closeAccount(u, u.id)
  }, 204)

  r.get('/users/me/summary', [...me], (ctx): BookingSummary => bookingSummary(openUser(ctx.auth.id).id))

  r.get('/users/me/sessions', [...me], (ctx): SessionResponse[] => sessionsOf(ctx.auth.id, ctx.auth.sessionId))

  r.delete('/users/me/sessions/:sessionId', [...me], (ctx) => {
    const id = uuidParam(ctx.params.sessionId)
    const s = liveSessions(ctx.auth.id).find(x => x.id === id)
    if (!s) fail(404, 'Session not found')
    s.revokedAt = nowIso()
  }, 204)

  r.get('/users/me/notifications', [...me], (ctx): PageResponse<NotificationResponse> => {
    const q = validate<{ page: number, limit: number }>(ctx.query, PAGINATION)
    return paginate(notificationsOf(openUser(ctx.auth.id).id, false), q.page, q.limit)
  })

  r.get('/users/me/activity', [...me], (ctx): PageResponse<ActivityItem> => {
    const q = validate<{ page: number, limit: number }>(ctx.query, PAGINATION)
    return paginate(activityOf(openUser(ctx.auth.id).id), q.page, q.limit)
  })

  r.post('/users/me/email', [...me], (ctx): MessageResponse => {
    const u = findUser(ctx.auth.id)
    if (!u || u.deletedAt) failBare(401)
    const dto = validate<ChangeEmailDto>(ctx.body, {
      newEmail: { checks: [isEmail, maxLength(255)], transform: lower },
      password: opt(isString, maxLength(200)),
    })
    assertPassword(u.password, dto.password)
    if (dto.newEmail === u.email.toLowerCase()) fail(400, 'This is already your email address')
    // A taken address gets the same answer and no code, so this can't probe for accounts.
    if (!userByEmail(dto.newEmail)) u.pendingEmail = dto.newEmail
    return { message: EMAIL_CHANGE_MESSAGE }
  }, 202)

  r.post('/users/me/email/confirm', [...me], (ctx): MyProfileResponse => {
    const u = openUser(ctx.auth.id)
    const dto = validate<{ otp: string }>(ctx.body, { otp: req(isString, isNotEmpty, maxLength(20)) })
    if (!u.pendingEmail) fail(400, INVALID_OTP)
    if (dto.otp !== MOCK_OTP) fail(401, INVALID_OTP)
    if (userByEmail(u.pendingEmail)) fail(409, 'Email address is already in use')
    Object.assign(u, { email: u.pendingEmail, pendingEmail: null, emailVerifiedAt: nowIso(), updatedAt: nowIso() })
    return myProfile(u)
  }, 200)

  // ── Telegram (USER only) ─────────────────────────────────────────────────
  r.post('/telegram/link', ['USER'], (ctx): TelegramLinkResponse => {
    if (db.telegram.some(t => t.userId === ctx.auth.id)) fail(409, 'Telegram is already linked. Unlink it before linking another chat.')
    const code = randomBytes(16).toString('base64url')
    const expiresAt = new Date(Date.now() + 10 * MINUTE).toISOString()
    db.telegramCodes = db.telegramCodes.filter(c => c.userId !== ctx.auth.id)
    // Mock only: the scheduled jobs complete this link 5 s later, as if the user pressed Start.
    db.telegramCodes.push({ userId: ctx.auth.id, code, createdAt: nowIso(), expiresAt })
    return { url: `https://t.me/space_booking_bot?start=${encodeURIComponent(code)}`, expiresAt }
  })

  r.get('/telegram/status', ['USER'], (ctx): TelegramStatusResponse => {
    const t = db.telegram.find(x => x.userId === ctx.auth.id)
    return { linked: !!t, username: t?.username ?? null, linkedAt: t?.linkedAt ?? null }
  })

  r.delete('/telegram/unlink', ['USER'], (ctx) => {
    db.telegram = db.telegram.filter(x => x.userId !== ctx.auth.id)
  }, 204)

  // ── Library (LMS) member link (USER only) ────────────────────────────────
  const toLink = (l: { system: string, memberId: string, linkedAt: string, eligible: boolean | null }): LibraryLinkResponse =>
    ({ system: l.system, memberId: l.memberId, linkedAt: l.linkedAt, eligible: l.eligible })

  r.post('/integrations/library/my-link', ['USER'], (ctx): LibraryLinkResponse => {
    const dto = validate<{ code: string }>(ctx.body, { code: req(isString, length(16, 64)) })
    const request = db.lmsCodes.find(c => c.code === dto.code && !c.usedAt && new Date(c.expiresAt).getTime() > Date.now())
    if (!request) fail(400, 'Invalid or expired link code')
    const existing = db.externalLinks.find(l => l.system === 'library' && (l.userId === ctx.auth.id || l.memberId === request.memberId))
    if (existing && existing.userId === ctx.auth.id && existing.memberId === request.memberId) return toLink(existing)
    if (existing) {
      fail(409, existing.userId === ctx.auth.id
        ? 'Your account is already linked to another library member; unlink it first'
        : 'This library member is already linked to another account')
    }
    request.usedAt = nowIso()
    const link = { userId: ctx.auth.id, system: 'library', memberId: request.memberId, linkedAt: nowIso(), eligible: null }
    db.externalLinks.push(link)
    return toLink(link)
  })

  r.get('/integrations/library/my-link', ['USER'], (ctx): LibraryLinkResponse => {
    const l = db.externalLinks.find(x => x.userId === ctx.auth.id && x.system === 'library')
    if (!l) fail(404, 'No library account linked')
    return toLink(l)
  })

  r.delete('/integrations/library/my-link', ['USER'], (ctx) => {
    const before = db.externalLinks.length
    db.externalLinks = db.externalLinks.filter(l => !(l.userId === ctx.auth.id && l.system === 'library'))
    if (db.externalLinks.length === before) fail(404, 'No library account linked')
  }, 204)
}

