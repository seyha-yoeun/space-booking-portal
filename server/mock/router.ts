/**
 * A tiny router with the behaviour of the Nest app around the handlers:
 * global prefix, AuthGuard + RolesGuard (`@Secured`), default status codes
 * (POST 201, others 200, explicit @HttpCode), Nest's 404 for unknown routes,
 * and the error body shape. Routes match in registration order, so register
 * static segments ('seats/available') before parameters ('seats/:seatId'),
 * as the controllers declare them.
 */
import { randomUUID } from 'node:crypto'
import type { ApiErrorBody, UserRole } from '#shared/types/api'
import { fail, failBare, HttpError } from './http'
import { verifyAccessToken } from './tokens'
import type { SessionMeta } from './tokens'

/** The same inputs the live backend receives from the BFF. */
export interface MockRequest {
  method: string
  /** Path after /api/v1, e.g. '/bookings/123'. */
  path: string
  query: Record<string, unknown>
  body: unknown
  /** Lower-case header names. */
  headers: Record<string, string>
}

export interface MockResponse {
  status: number
  data: unknown
  headers: Headers
}

/** What @CurrentAuthUser() gives a handler: from the JWT, never from the request body. */
export interface AuthUser { id: string, role: UserRole, sessionId: string }

export interface Ctx<A extends AuthUser | null = AuthUser | null> {
  params: Record<string, string>
  query: Record<string, unknown>
  body: unknown
  headers: Record<string, string>
  meta: SessionMeta
  auth: A
}

/** Public, any signed-in user (`@Secured()`), or these roles (`@Secured(...roles)`). */
type Access = 'public' | 'signed-in' | UserRole[]

interface Route {
  method: string
  segments: string[]
  access: Access
  status: number
  handler: (ctx: Ctx<AuthUser>) => unknown
}

const VALID_REQUEST_ID = /^[\w.-]{1,128}$/

/** RolesGuard.hasRequiredRole: SUPER_ADMIN also passes ADMIN routes. */
export function hasRole(role: UserRole, required: readonly UserRole[]) {
  return required.includes(role) || (role === 'SUPER_ADMIN' && required.includes('ADMIN'))
}

export class Router {
  private routes: Route[] = []

  add(method: string, path: string, access: Access, handler: Route['handler'], status?: number) {
    this.routes.push({
      method,
      segments: path.split('/').filter(Boolean),
      access,
      status: status ?? (method === 'POST' ? 201 : 200),
      handler,
    })
  }

  get(path: string, access: Access, handler: Route['handler'], status?: number) { this.add('GET', path, access, handler, status) }
  post(path: string, access: Access, handler: Route['handler'], status?: number) { this.add('POST', path, access, handler, status) }
  patch(path: string, access: Access, handler: Route['handler'], status?: number) { this.add('PATCH', path, access, handler, status) }
  delete(path: string, access: Access, handler: Route['handler'], status?: number) { this.add('DELETE', path, access, handler, status) }

  handle(req: MockRequest): MockResponse {
    const incomingId = req.headers['x-request-id']
    const headers = new Headers({
      'content-type': 'application/json; charset=utf-8',
      'x-request-id': incomingId && VALID_REQUEST_ID.test(incomingId) ? incomingId : randomUUID(),
    })
    const method = req.method.toUpperCase()
    try {
      const { route, params } = this.match(method, req.path)
      const ctx: Ctx = {
        params,
        query: { ...req.query },
        body: req.body,
        headers: req.headers,
        meta: sessionMeta(req.headers),
        auth: route.access === 'public' ? null : authenticate(req.headers, route.access),
      }
      const result = route.handler(ctx as Ctx<AuthUser>)
      if (route.status === 204) {
        headers.delete('content-type')
        return { status: 204, data: null, headers }
      }
      // A deep copy, so nobody can change the database by editing a response.
      return { status: route.status, data: result === undefined ? null : JSON.parse(JSON.stringify(result)), headers }
    }
    catch (e) {
      if (e instanceof HttpError) return { status: e.statusCode, data: e.body, headers }
      console.error('[mock] Unhandled error', e)
      const body: ApiErrorBody = { statusCode: 500, message: 'Internal server error' }
      return { status: 500, data: body, headers }
    }
  }

  private match(method: string, path: string): { route: Route, params: Record<string, string> } {
    const parts = path.split('/').filter(Boolean)
    for (const route of this.routes) {
      if (route.method !== method || route.segments.length !== parts.length) continue
      const params: Record<string, string> = {}
      const ok = route.segments.every((seg, i) => {
        if (seg.startsWith(':')) {
          params[seg.slice(1)] = decodeURIComponent(parts[i]!)
          return true
        }
        return seg === parts[i]
      })
      if (ok) return { route, params }
    }
    // Express/Nest: unknown path or method.
    fail(404, `Cannot ${method} /api/v1${path}`)
  }
}

/** AuthGuard then RolesGuard. */
function authenticate(headers: Record<string, string>, access: Access): AuthUser {
  const [type, token, ...rest] = (headers.authorization ?? '').trim().split(/\s+/)
  if (type?.toLowerCase() !== 'bearer' || !token || rest.length) fail(401, 'No token provided')
  const claims = verifyAccessToken(token)
  if (!claims) failBare(401)
  if (Array.isArray(access) && !hasRole(claims.role, access)) fail(403, 'Access denied: insufficient role')
  return { id: claims.sub, role: claims.role, sessionId: claims.sid }
}

/**
 * @Ip() and user-agent. The BFF appends the client address to X-Forwarded-For,
 * so the last entry is the one it saw (the real backend sees the proxy's IP
 * until it trusts the proxy; see docs/ARCHITECTURE.md).
 */
function sessionMeta(headers: Record<string, string>): SessionMeta {
  const ip = headers['x-forwarded-for']?.split(',').map(s => s.trim()).filter(Boolean).pop() ?? null
  return { ip, userAgent: headers['user-agent'] ?? null }
}
