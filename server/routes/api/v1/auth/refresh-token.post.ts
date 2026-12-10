/**
 * POST /api/v1/auth/refresh-token: renews the session from the refresh
 * cookie (any token in the body is ignored) and answers `{ user }`. The
 * catch-all already refreshes on demand; this is for an explicit renewal.
 */
import type { SessionUserResponse } from '#shared/types/api'

export default defineBffHandler(async (event) => {
  const { refreshToken } = readSessionCookies(event)
  if (!refreshToken) {
    clearSessionCookies(event)
    setResponseHeader(event, SESSION_ENDED_HEADER, 'expired')
    throw new BffError(401, { statusCode: 401, message: 'Invalid refresh token', error: 'Unauthorized' })
  }
  const outcome = await refreshSession(event, refreshToken)
  if (outcome.ok) {
    setSessionCookies(event, outcome.session)
    return relay(event, outcome.res, { user: outcome.session.user } satisfies SessionUserResponse)
  }
  if (outcome.definitive) {
    clearSessionCookies(event)
    setResponseHeader(event, SESSION_ENDED_HEADER, 'expired')
  }
  return relay(event, outcome.res)
})
