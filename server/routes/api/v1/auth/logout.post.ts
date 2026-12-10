/**
 * POST /api/v1/auth/logout: revokes this browser's refresh token upstream
 * (best effort) and ALWAYS clears the cookies and answers 200, so signing
 * out works even when the API is unreachable or the session already ended.
 */
import type { MessageResponse } from '#shared/types/api'

export default defineBffHandler(async (event) => {
  let { accessToken, refreshToken } = readSessionCookies(event)
  try {
    // The API's logout needs a valid access token: renew it first if needed.
    if (refreshToken && accessTokenTtl(accessToken) <= 30) {
      const outcome = await refreshSession(event, refreshToken)
      accessToken = outcome.ok ? outcome.session.accessToken : undefined
      refreshToken = outcome.ok ? outcome.session.refreshToken : undefined
    }
    if (refreshToken && accessToken) {
      await upstream(event, {
        method: 'POST', path: '/auth/logout', body: { refreshToken }, headers: { authorization: `Bearer ${accessToken}` },
      })
    }
  }
  catch (e) {
    console.error('[bff] logout: could not revoke the session upstream', e)
  }
  clearSessionCookies(event)
  setResponseStatus(event, 200)
  return { message: 'Logout successful' } satisfies MessageResponse
})
