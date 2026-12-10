/**
 * /auth: src/auth/controllers/auth.controller.ts and services/auth.service.ts.
 * OTP codes are never mailed in mock mode: every OTP flow accepts MOCK_OTP.
 * Social sign-in (/auth/google, /auth/facebook) is not mocked.
 */
import type { AdminRequestResponse, AuthUserResponse, ChangePasswordDto, LoginDto, MessageResponse, RegisterDto, ResetPasswordDto, VerifyEmailDto } from '#shared/types/api'
import { db, findUser, nowIso, userByEmail, uid } from '../db'
import { byteLength } from '../encoding'
import { fail, failBare } from '../http'
import type { Router } from '../router'
import { issueSession, revokeAllSessions, revokeRefreshToken, rotateRefreshToken, toAuthUser } from '../tokens'
import { isEmail, isInt, isNotEmpty, isString, maxLength, min, minLength, req, uuidParam, validate } from '../validate'
import type { Check } from '../validate'

/** The only code every OTP flow accepts in mock mode (verify email, reset password, email change). */
export const MOCK_OTP = '123456'

export const INVALID_OTP = 'Invalid or expired OTP'
const INVALID_CREDENTIALS = 'Invalid email or password'
const MESSAGES = {
  register: 'Registration received. Check your email for the verification code.',
  adminRegister: 'Registration received. Verify your email; a Super Admin will then review the admin request.',
  resend: 'If the account needs verification, a new code has been sent.',
  forgot: 'If an account exists for this email, a password reset code has been sent.',
}

/** bcrypt only reads 72 bytes, so the API refuses longer new passwords. */
export const passwordBytes: Check = (v, p) =>
  typeof v === 'string' && byteLength(v) > 72 ? `${p} must be at most 72 bytes` : null
const newPassword = req(isString, minLength(8), passwordBytes)
const email = req(isEmail)
const otp = req(isString, isNotEmpty)

/** Deleted accounts behave exactly like unknown ones on the public routes. */
const liveByEmail = (address: unknown) => {
  const u = typeof address === 'string' ? userByEmail(address) : undefined
  return u && !u.deletedAt ? u : undefined
}

export function registerAuthRoutes(r: Router) {
  r.post('/auth/register', 'public', (ctx): MessageResponse => {
    const dto = validate<RegisterDto>(ctx.body, {
      email, password: newPassword, roleId: req(isInt, min(1)),
      name: req(isString, isNotEmpty, maxLength(100)),
    })
    const role = db.roles.find(x => x.id === dto.roleId)
    if (!role) fail(409, 'Requested role is not configured')
    if (role.name === 'SUPER_ADMIN') fail(403, 'SUPER_ADMIN accounts can only be created by a SUPER_ADMIN')
    if (role.name !== 'USER' && role.name !== 'ADMIN') fail(403, 'This role cannot be used for registration')
    const isAdminRequest = role.name === 'ADMIN'
    // Same answer for a taken email: no account enumeration.
    if (!userByEmail(dto.email)) {
      const t = nowIso()
      db.users.push({
        id: uid(), name: dto.name, email: dto.email, avatarUrl: null, role: 'USER', isActive: true, emailVerifiedAt: null,
        noShowCount: 0, adminRequestStatus: isAdminRequest ? 'PENDING' : null, adminRequestedAt: isAdminRequest ? t : null,
        createdAt: t, updatedAt: t, deletedAt: null, password: dto.password, googleLinked: false, pendingEmail: null,
      })
    }
    return { message: isAdminRequest ? MESSAGES.adminRegister : MESSAGES.register }
  })

  r.post('/auth/verify-email', 'public', (ctx): MessageResponse => {
    const dto = validate<VerifyEmailDto>(ctx.body, { email, otp })
    const u = liveByEmail(dto.email)
    if (!u || u.emailVerifiedAt || dto.otp !== MOCK_OTP) fail(401, INVALID_OTP)
    u.emailVerifiedAt = nowIso()
    return { message: 'Email verified successfully' }
  })

  r.post('/auth/resend-otp', 'public', (ctx): MessageResponse => {
    validate(ctx.body, { email })
    return { message: MESSAGES.resend }
  })

  r.post('/auth/login', 'public', (ctx) => {
    const dto = validate<LoginDto>(ctx.body, { email, password: req(isString, minLength(8)) })
    const u = liveByEmail(dto.email)
    if (!u || !u.password || u.password !== dto.password) fail(401, INVALID_CREDENTIALS)
    // Only after a correct password, so these reveal nothing new.
    if (!u.emailVerifiedAt) fail(401, 'Email address is not verified')
    if (!u.isActive) fail(403, 'Account is suspended')
    if (u.adminRequestStatus === 'PENDING') fail(403, 'Admin registration is awaiting approval')
    return issueSession(u, ctx.meta).session
  })

  r.post('/auth/refresh-token', 'public', (ctx) => {
    const dto = validate<{ refreshToken: string }>(ctx.body, { refreshToken: req(isString, isNotEmpty) })
    return rotateRefreshToken(dto.refreshToken, ctx.meta)
  })

  r.post('/auth/forgot-password', 'public', (ctx): MessageResponse => {
    validate(ctx.body, { email })
    return { message: MESSAGES.forgot }
  })

  r.post('/auth/reset-password', 'public', (ctx): MessageResponse => {
    const dto = validate<ResetPasswordDto>(ctx.body, { email, otp, newPassword })
    const u = liveByEmail(dto.email)
    if (!u || dto.otp !== MOCK_OTP) fail(401, INVALID_OTP)
    // Password replaced and every session revoked, all or nothing.
    u.password = dto.newPassword
    u.updatedAt = nowIso()
    revokeAllSessions(u.id)
    return { message: 'Password reset successfully' }
  })

  r.post('/auth/logout', 'signed-in', (ctx): MessageResponse => {
    const dto = validate<{ refreshToken: string }>(ctx.body, { refreshToken: req(isString, isNotEmpty) })
    revokeRefreshToken(ctx.auth.id, dto.refreshToken)
    return { message: 'Logout successful' }
  })

  r.post('/auth/logout-all', 'signed-in', (ctx): MessageResponse => {
    revokeAllSessions(ctx.auth.id)
    return { message: 'Logged out on all devices' }
  })

  r.get('/auth/me', 'signed-in', (ctx): AuthUserResponse => {
    const u = findUser(ctx.auth.id)
    if (!u || u.deletedAt) failBare(401)
    return toAuthUser(u)
  })

  r.patch('/auth/change-password', 'signed-in', (ctx): MessageResponse => {
    const dto = validate<ChangePasswordDto>(ctx.body, { currentPassword: req(isString, minLength(8)), newPassword })
    const u = findUser(ctx.auth.id)
    if (!u || !u.password || u.password !== dto.currentPassword) fail(401, 'Current password is incorrect')
    // New password and signing out everywhere (this device too) go together.
    u.password = dto.newPassword
    u.updatedAt = nowIso()
    revokeAllSessions(u.id)
    return { message: 'Password changed successfully' }
  })

  const assertSuperAdmin = (id: string) => {
    if (findUser(id)?.role !== 'SUPER_ADMIN') fail(403, 'Super Admin access required')
  }
  const pendingRequest = (userId: string | undefined) => {
    const u = findUser(uuidParam(userId))
    if (!u || u.adminRequestStatus !== 'PENDING' || !u.emailVerifiedAt) fail(404, 'Pending admin registration not found')
    return u
  }

  r.get('/auth/admin-requests', ['SUPER_ADMIN'], (ctx): AdminRequestResponse[] => {
    assertSuperAdmin(ctx.auth.id)
    // Only verified requests: nobody approves an address no one has proven to own.
    return db.users
      .filter(u => u.adminRequestStatus === 'PENDING' && u.emailVerifiedAt)
      .sort((a, b) => (a.adminRequestedAt ?? '').localeCompare(b.adminRequestedAt ?? ''))
      .map(u => ({ id: u.id, email: u.email, name: u.name, requestedAt: u.adminRequestedAt, status: u.adminRequestStatus }))
  })

  r.post('/auth/admin-requests/:userId/approve', ['SUPER_ADMIN'], (ctx): MessageResponse => {
    assertSuperAdmin(ctx.auth.id)
    const u = pendingRequest(ctx.params.userId)
    Object.assign(u, { role: 'ADMIN', adminRequestStatus: 'APPROVED', updatedAt: nowIso() })
    return { message: 'Admin registration approved successfully' }
  })

  r.post('/auth/admin-requests/:userId/reject', ['SUPER_ADMIN'], (ctx): MessageResponse => {
    assertSuperAdmin(ctx.auth.id)
    const u = pendingRequest(ctx.params.userId)
    Object.assign(u, { adminRequestStatus: 'REJECTED', updatedAt: nowIso() })
    return { message: 'Admin registration rejected successfully' }
  })

  r.get('/auth/admin-only', ['ADMIN'], () => ({ message: 'Admin access granted' }))
}

/** Sensitive self-service actions re-check the password; Google-only accounts have none. */
export function assertPassword(password: string | null, given: string | undefined) {
  if (password !== null && password !== given) fail(401, 'Password is incorrect')
}
