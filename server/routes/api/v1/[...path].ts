/**
 * /api/v1/** → space-booking-api /api/v1/** (or the development mock).
 * Forwards method, query, JSON body and safe headers; adds the bearer token
 * from the session cookie (refreshing it when needed); relays status, body
 * and safe response headers. The cookie-setting auth routes live in ./auth.
 */
const NO_BODY = new Set(['GET', 'HEAD', 'OPTIONS'])

/** Public /auth routes: no bearer, no refresh, and a 401 there is an answer, not a lost session. */
const PUBLIC_AUTH = new Set(['/auth/register', '/auth/verify-email', '/auth/resend-otp', '/auth/forgot-password', '/auth/reset-password'])

export default defineBffHandler(async (event) => {
  const method = event.method.toUpperCase()
  const path = apiPath(getRouterParam(event, 'path'))
  const query = getQuery(event)
  const body = NO_BODY.has(method) ? undefined : await readJsonBody(event)

  if (PUBLIC_AUTH.has(path)) return relay(event, await upstream(event, { method, path, query, body }))

  const { res, accessToken } = await callWithSession(event, { method, path, query, body })
  if (isSuccess(res.status) && endsOwnSession(method, path, accessToken)) {
    clearSessionCookies(event)
    setResponseHeader(event, SESSION_ENDED_HEADER, 'revoked')
  }
  return relay(event, res)
})

/**
 * The raw (still encoded) path after /api/v1. Segments that decode to '.' or
 * '..' or contain a slash would let URL normalisation step outside /api/v1
 * upstream, so they are refused like an unknown route.
 */
function apiPath(param: string | undefined): string {
  const segments = (param ?? '').split('/').filter(Boolean)
  const unsafe = segments.some((s) => {
    try {
      const decoded = decodeURIComponent(s)
      return decoded === '.' || decoded === '..' || /[/\\]/.test(decoded)
    }
    catch {
      return true
    }
  })
  if (unsafe) throw new BffError(404, { statusCode: 404, message: 'Not Found', error: 'Not Found' })
  return `/${segments.join('/')}`
}

/**
 * Successful calls after which the API has revoked this browser's own
 * session (checked against the backend): closing the account, changing the
 * password (signs out everywhere), and signing out this device from the
 * sessions list. Changing one's own role or revoking one's own sessions
 * through /admin/users is refused by the account policy, so it never happens.
 */
function endsOwnSession(method: string, path: string, accessToken: string | undefined): boolean {
  if (method === 'DELETE' && path === '/users/me') return true
  if (method === 'PATCH' && path === '/auth/change-password') return true
  const session = /^\/users\/me\/sessions\/([^/]+)$/.exec(path)
  return method === 'DELETE' && !!session && session[1] === decodeAccessToken(accessToken)?.sid
}
