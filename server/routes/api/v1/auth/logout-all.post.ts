/**
 * POST /api/v1/auth/logout-all: revokes every session of the user. Cookies
 * are cleared when it worked (or the session was already gone); on other
 * errors they stay, so the user can retry and still sees the failure.
 */
export default defineBffHandler(async (event) => {
  const { res } = await callWithSession(event, { method: 'POST', path: '/auth/logout-all' })
  if (isSuccess(res.status) || res.status === 401) clearSessionCookies(event)
  return relay(event, res)
})
