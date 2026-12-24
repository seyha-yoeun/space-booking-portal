/**
 * Admin accounts, roles, API clients and the LMS resync:
 * src/users (admin-users.controller, account-status / admin-accounts services,
 * policies/account-policy.ts), src/roles, src/api-clients and
 * src/integrations/library/controllers/admin-library-places.controller.ts.
 */
import type {
  ActivityItem, AdminUpdateUserDto, ApiClientResponse, ApiClientWithKeyResponse, AssignableRole, CreateApiClientDto,
  CreateUserDto, LibraryResyncResponse, ListUsersQuery, NotificationResponse, PageResponse, RoleResponse, SessionResponse,
  UpdateApiClientDto, UserDetailResponse, UserResponse, UserStatsResponse,
} from '#shared/types/api'
import { API_CLIENT_SCOPES, PROTECTED_ROLES } from '#shared/domain'
import { DAY } from '#shared/utils/time'
import { bookingSummary, db, findUser, linkedAccounts, ms, nowIso, paginate, resolveOrder, sortRows, toUser, uid } from '../db'
import { randomToken } from '../encoding'
import { fail } from '../http'
import type { AuthUser, Router } from '../router'
import type { ApiClientRow, UserRow } from '../schema'
import { revokeAllSessions } from '../tokens'
import { activityOf, closeAccount, notificationsOf, PROFILE_FIELDS, sessionsOf } from './me'
import {
  arrayUnique, eachIn, isArray, isBoolean, isEmail, isIn, isInt, isNotEmpty, isString, length, lower, matches, max, maxLength,
  min, opt, PAGINATION, req, sortable, toBool, toNumber, trim, upper, uuidParam, validate,
} from '../validate'
import type { Schema } from '../validate'

type AccountAction = 'suspend' | 'reactivate' | 'delete' | 'restore' | 'edit' | 'verify' | 'manage sessions of'

/** ADMIN → USERs; SUPER_ADMIN → USERs and ADMINs; never a SUPER_ADMIN, yourself, or as a suspended/closed actor. */
export function canManage(actor: UserRow | undefined, target: UserRow): boolean {
  if (!actor || !actor.isActive || actor.deletedAt || actor.id === target.id) return false
  if (target.role === 'SUPER_ADMIN') return false
  return actor.role === 'SUPER_ADMIN' || (actor.role === 'ADMIN' && target.role === 'USER')
}

/** AccountStatusService.authorize: 404, then 403 by policy, then 409 if closed (unless allowed). */
function authorize(auth: AuthUser, userId: string | undefined, action: AccountAction, allowClosed = false): UserRow {
  const target = findUser(uuidParam(userId))
  if (!target) fail(404, 'User not found')
  if (!canManage(findUser(auth.id), target)) fail(403, `You cannot ${action} this account`)
  if (target.deletedAt && !allowClosed) fail(409, 'Account is closed; restore it first')
  return target
}

function requireUser(userId: string | undefined): UserRow {
  const u = findUser(uuidParam(userId))
  if (!u) fail(404, 'User not found')
  return u
}

const isSuperAdmin = (id: string) => {
  const u = findUser(id)
  return !!u && u.isActive && !u.deletedAt && u.role === 'SUPER_ADMIN'
}

// ── Roles ──────────────────────────────────────────────────────────────────
const ROLE_NAME = { checks: [isString, length(2, 30), matches(/^[A-Z][A-Z0-9_]*$/, 'name must start with a letter and contain only letters, digits and underscores')], transform: upper }

function requireRole(idParam: string | undefined) {
  const id = toNumber(idParam)
  const errors = [isInt(id, 'id'), min(1)(id, 'id'), max(2_147_483_647)(id, 'id')].filter((e): e is string => typeof e === 'string')
  if (errors.length) fail(400, errors)
  const role = db.roles.find(r => r.id === id)
  if (!role) fail(404, `Role ${id} not found`)
  return role
}

// ── API clients ────────────────────────────────────────────────────────────
const B62 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
const rand62 = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => B62[x % 62]).join('')
const toClient = (c: ApiClientRow): ApiClientResponse => ({
  id: c.id, name: c.name, keyPrefix: c.keyPrefix, scopes: [...c.scopes], isActive: c.isActive, lastUsedAt: c.lastUsedAt, createdAt: c.createdAt,
})
/** `sbk_<live|test>_<prefix>_<secret>`, returned once. */
function withNewKey(c: ApiClientRow): ApiClientWithKeyResponse {
  c.keyPrefix = rand62(8)
  return { ...toClient(c), apiKey: `sbk_${c.env}_${c.keyPrefix}_${rand62(43)}` }
}
function requireClient(id: string | undefined) {
  const c = db.apiClients.find(x => x.id === uuidParam(id))
  if (!c) fail(404, 'API client not found')
  return c
}
const clientNameTaken = (name: string, except?: string) => db.apiClients.some(c => c.id !== except && c.name.toLowerCase() === name.toLowerCase())
const SCOPES: Schema = { scopes: req(isArray, arrayUnique(), eachIn(API_CLIENT_SCOPES.map(s => s.value))) }

export function registerAdminRoutes(r: Router) {
  // ── Accounts ─────────────────────────────────────────────────────────────
  r.get('/admin/users/stats', ['ADMIN'], (): UserStatsResponse => {
    const open = db.users.filter(u => !u.deletedAt)
    const since = (days: number) => db.users.filter(u => Date.now() - ms(u.createdAt) <= days * DAY).length
    return {
      total: open.length,
      byRole: [...db.roles].sort((a, b) => a.name.localeCompare(b.name)).map(role => ({ role: role.name, count: open.filter(u => u.role === role.name).length })),
      active: open.filter(u => u.isActive).length,
      suspended: open.filter(u => !u.isActive).length,
      unverified: open.filter(u => !u.emailVerifiedAt).length,
      deleted: db.users.length - open.length,
      pendingAdminRequests: open.filter(u => u.adminRequestStatus === 'PENDING' && u.emailVerifiedAt).length,
      newLast7Days: since(7),
      newLast30Days: since(30),
      topNoShows: open.filter(u => u.noShowCount > 0).sort((a, b) => b.noShowCount - a.noShowCount || a.name.localeCompare(b.name)).slice(0, 5)
        .map(u => ({ id: u.id, name: u.name, noShowCount: u.noShowCount })),
    }
  })

  r.get('/admin/users', ['ADMIN'], (ctx): PageResponse<UserResponse> => {
    const q = validate<ListUsersQuery & { page: number, limit: number }>(ctx.query, {
      ...sortable(['createdAt', 'name', 'email']),
      role: opt(isIn(['ADMIN', 'SUPER_ADMIN', 'USER'])),
      isActive: { checks: [isBoolean], optional: true, transform: toBool },
      deleted: { checks: [isBoolean], optional: true, transform: toBool },
      adminRequestStatus: opt(isIn(['PENDING', 'APPROVED', 'REJECTED'])),
      q: { checks: [isString, maxLength(100)], optional: true, transform: trim },
    })
    const term = q.q?.toLowerCase()
    const rows = db.users.filter(u =>
      (q.deleted ? !!u.deletedAt : !u.deletedAt)
      && (!q.role || u.role === q.role)
      && (q.isActive === undefined || u.isActive === q.isActive)
      && (!q.adminRequestStatus || u.adminRequestStatus === q.adminRequestStatus)
      && (!term || u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)))
    const { by, order } = resolveOrder(q.sortBy, q.order, { sortBy: 'createdAt', order: 'DESC' })
    const key = (u: UserRow) => (by === 'name' ? u.name.toLowerCase() : by === 'email' ? u.email.toLowerCase() : u.createdAt)
    return paginate(sortRows(rows, key, order).map(toUser), q.page, q.limit)
  })

  r.post('/admin/users', ['ADMIN'], (ctx): UserResponse => {
    const dto = validate<CreateUserDto>(ctx.body, {
      name: { checks: [isString, length(1, 100), matches(/^\P{Cc}*$/u, 'name must not contain control characters')], transform: trim },
      email: { checks: [isEmail, maxLength(255)], transform: lower },
      role: opt(isIn(['USER', 'ADMIN'])),
    })
    const role: AssignableRole = dto.role ?? 'USER'
    if (role === 'ADMIN' && !isSuperAdmin(ctx.auth.id)) fail(403, 'Only a SUPER_ADMIN can create ADMIN accounts')
    if (db.users.some(u => u.email.toLowerCase() === dto.email)) fail(409, 'Email address is already in use')
    const t = nowIso()
    // Verified, with a random password: the user sets theirs with a reset code.
    const u: UserRow = {
      id: uid(), name: dto.name, email: dto.email, avatarUrl: null, role, isActive: true, emailVerifiedAt: t, noShowCount: 0,
      adminRequestStatus: role === 'ADMIN' ? 'APPROVED' : null, adminRequestedAt: null, createdAt: t, updatedAt: t, deletedAt: null,
      password: randomToken(24), googleLinked: false, pendingEmail: null,
    }
    db.users.push(u)
    return toUser(u)
  })

  r.get('/admin/users/:userId', ['ADMIN'], (ctx): UserDetailResponse => {
    const u = requireUser(ctx.params.userId)
    return { ...toUser(u), hasPassword: !!u.password, googleLinked: u.googleLinked, linkedAccounts: linkedAccounts(u.id), bookings: bookingSummary(u.id) }
  })

  r.patch('/admin/users/:userId', ['ADMIN'], (ctx): UserResponse => {
    const u = authorize(ctx.auth, ctx.params.userId, 'edit')
    const { resetNoShowCount, ...fields } = validate<AdminUpdateUserDto>(ctx.body, { ...PROFILE_FIELDS, resetNoShowCount: opt(isBoolean) })
    Object.assign(u, fields, { updatedAt: nowIso() })
    if (resetNoShowCount) u.noShowCount = 0
    return toUser(u)
  })

  r.patch('/admin/users/:userId/role', ['ADMIN'], (ctx): UserResponse => {
    if (!isSuperAdmin(ctx.auth.id)) fail(403, 'Only a SUPER_ADMIN can change roles')
    const u = authorize(ctx.auth, ctx.params.userId, 'edit')
    const { role } = validate<{ role: AssignableRole }>(ctx.body, { role: req(isIn(['USER', 'ADMIN'])) })
    if (u.role === role) return toUser(u)
    if (u.adminRequestStatus === 'PENDING') fail(400, 'This user has a pending admin request; approve or reject it instead')
    u.role = role
    if (role === 'ADMIN') u.adminRequestStatus = 'APPROVED'
    u.updatedAt = nowIso()
    // Signed out everywhere so the next token carries the new role.
    revokeAllSessions(u.id)
    return toUser(u)
  })

  r.delete('/admin/users/:userId', ['ADMIN'], (ctx) => {
    const u = authorize(ctx.auth, ctx.params.userId, 'delete', true)
    if (!u.deletedAt) closeAccount(u, ctx.auth.id)
  }, 204)

  r.post('/admin/users/:userId/restore', ['ADMIN'], (ctx) => {
    const u = authorize(ctx.auth, ctx.params.userId, 'restore', true)
    // Cancelled bookings stay cancelled.
    if (u.deletedAt) Object.assign(u, { deletedAt: null, updatedAt: nowIso() })
  }, 204)

  r.post('/admin/users/:userId/suspend', ['ADMIN'], (ctx) => {
    const u = authorize(ctx.auth, ctx.params.userId, 'suspend')
    if (!u.isActive) return
    Object.assign(u, { isActive: false, updatedAt: nowIso() })
    revokeAllSessions(u.id)
  }, 204)

  r.post('/admin/users/:userId/reactivate', ['ADMIN'], (ctx) => {
    const u = authorize(ctx.auth, ctx.params.userId, 'reactivate')
    if (!u.isActive) Object.assign(u, { isActive: true, updatedAt: nowIso() })
  }, 204)

  r.post('/admin/users/:userId/verify-email', ['ADMIN'], (ctx) => {
    const u = authorize(ctx.auth, ctx.params.userId, 'verify')
    u.emailVerifiedAt ??= nowIso()
  }, 204)

  r.get('/admin/users/:userId/sessions', ['ADMIN'], (ctx): SessionResponse[] =>
    sessionsOf(authorize(ctx.auth, ctx.params.userId, 'manage sessions of', true).id, null))

  r.post('/admin/users/:userId/revoke-sessions', ['ADMIN'], (ctx) => {
    revokeAllSessions(authorize(ctx.auth, ctx.params.userId, 'manage sessions of', true).id)
  }, 204)

  r.get('/admin/users/:userId/notifications', ['ADMIN'], (ctx): PageResponse<NotificationResponse> => {
    const u = requireUser(ctx.params.userId)
    const q = validate<{ page: number, limit: number }>(ctx.query, PAGINATION)
    return paginate(notificationsOf(u.id, true), q.page, q.limit)
  })

  r.get('/admin/users/:userId/activity', ['ADMIN'], (ctx): PageResponse<ActivityItem> => {
    const u = requireUser(ctx.params.userId)
    const q = validate<{ page: number, limit: number }>(ctx.query, PAGINATION)
    return paginate(activityOf(u.id), q.page, q.limit)
  })

  // ── Roles ────────────────────────────────────────────────────────────────
  r.post('/admin/roles', ['ADMIN'], (ctx): RoleResponse => {
    const { name } = validate<{ name: string }>(ctx.body, { name: ROLE_NAME })
    if (db.roles.some(x => x.name === name)) fail(409, `Role "${name}" already exists`)
    const t = nowIso()
    const role = { id: Math.max(0, ...db.roles.map(x => x.id)) + 1, name, createdAt: t, updatedAt: t }
    db.roles.push(role)
    return { ...role }
  })

  r.get('/admin/roles', ['ADMIN'], (ctx): PageResponse<RoleResponse> => {
    const q = validate<{ page: number, limit: number, sortBy?: 'id' | 'name', order?: 'ASC' | 'DESC', search?: string }>(ctx.query, {
      ...sortable(['id', 'name']), search: { checks: [isString, length(1, 30)], optional: true, transform: upper },
    })
    const rows = db.roles.filter(x => !q.search || x.name.includes(q.search))
    const { by, order } = resolveOrder(q.sortBy, q.order, { sortBy: 'id', order: 'ASC' })
    return paginate(sortRows(rows, x => (by === 'name' ? x.name : x.id), order).map(x => ({ ...x })), q.page, q.limit)
  })

  r.get('/admin/roles/:id', ['ADMIN'], (ctx): RoleResponse => ({ ...requireRole(ctx.params.id) }))

  r.patch('/admin/roles/:id', ['ADMIN'], (ctx): RoleResponse => {
    const role = requireRole(ctx.params.id)
    const { name } = validate<{ name?: string }>(ctx.body, { name: { ...ROLE_NAME, optional: true } })
    if (name === undefined) return { ...role }
    if (PROTECTED_ROLES.includes(role.name)) fail(409, `Role ${role.name} cannot be renamed`)
    if (db.roles.some(x => x.name === name && x.id !== role.id)) fail(409, `Role "${name}" already exists`)
    Object.assign(role, { name, updatedAt: nowIso() })
    return { ...role }
  })

  r.delete('/admin/roles/:id', ['ADMIN'], (ctx) => {
    const role = requireRole(ctx.params.id)
    if (PROTECTED_ROLES.includes(role.name)) fail(409, `Role ${role.name} cannot be deleted`)
    db.roles = db.roles.filter(x => x.id !== role.id)
  }, 204)

  // ── API clients ──────────────────────────────────────────────────────────
  r.post('/admin/api-clients', ['ADMIN'], (ctx): ApiClientWithKeyResponse => {
    const dto = validate<CreateApiClientDto>(ctx.body, { name: { checks: [isString, isNotEmpty, maxLength(100)], transform: trim }, ...SCOPES })
    if (clientNameTaken(dto.name)) fail(409, 'An API client with this name already exists')
    const c: ApiClientRow = { id: uid(), name: dto.name, keyPrefix: '', scopes: dto.scopes, isActive: true, lastUsedAt: null, createdAt: nowIso(), env: 'live' }
    db.apiClients.push(c)
    return withNewKey(c)
  })

  r.get('/admin/api-clients', ['ADMIN'], (ctx): PageResponse<ApiClientResponse> => {
    const q = validate<{ page: number, limit: number, sortBy?: string, order?: 'ASC' | 'DESC' }>(ctx.query, sortable(['name', 'createdAt']))
    const { by, order } = resolveOrder(q.sortBy, q.order, { sortBy: 'name', order: 'ASC' })
    return paginate(sortRows(db.apiClients, c => (by === 'createdAt' ? c.createdAt : c.name.toLowerCase()), order).map(toClient), q.page, q.limit)
  })

  r.get('/admin/api-clients/:clientId', ['ADMIN'], (ctx): ApiClientResponse => toClient(requireClient(ctx.params.clientId)))

  r.patch('/admin/api-clients/:clientId', ['ADMIN'], (ctx): ApiClientResponse => {
    const c = requireClient(ctx.params.clientId)
    const dto = validate<UpdateApiClientDto>(ctx.body, {
      name: { checks: [isString, isNotEmpty, maxLength(100)], optional: true, transform: trim },
      scopes: { ...SCOPES.scopes!, optional: true },
      isActive: opt(isBoolean),
    })
    if (dto.name && clientNameTaken(dto.name, c.id)) fail(409, 'An API client with this name already exists')
    Object.assign(c, dto)
    return toClient(c)
  })

  r.post('/admin/api-clients/:clientId/rotate-key', ['ADMIN'], (ctx): ApiClientWithKeyResponse => withNewKey(requireClient(ctx.params.clientId)))

  // ── LMS resync (:placeId is the LMS id) ──────────────────────────────────
  r.post('/admin/integrations/library/places/:placeId/resync', ['ADMIN'], (ctx): LibraryResyncResponse => {
    const lmsId = ctx.params.placeId ?? ''
    if (!/^[\w-]{1,64}$/.test(lmsId)) fail(400, 'placeId must match [0-9A-Za-z_-]{1,64}')
    const p = db.lmsPlaces.find(x => x.lmsId === lmsId)
    if (!p) fail(404, `LMS has no place ${lmsId}`)
    if (p.outcome === 'rejected') return { result: 'rejected', code: p.code }
    if (p.outcome === 'stale') return { result: 'stale' }
    p.revision++
    return { result: 'applied', cancelledBookings: 0 }
  }, 200)
}
