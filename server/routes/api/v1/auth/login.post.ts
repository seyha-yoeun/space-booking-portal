/**
 * POST /api/v1/auth/login: the tokens go into httpOnly cookies; the browser
 * only gets `{ user }`.
 */
import type { AuthSessionResponse, SessionUserResponse } from '#shared/types/api'

export default defineBffHandler(async (event) => {
  const res = await upstream<AuthSessionResponse>(event, { method: 'POST', path: '/auth/login', body: await readJsonBody(event) })
  if (!isSuccess(res.status)) return relay(event, res)
  setSessionCookies(event, res.data)
  return relay(event, res, { user: res.data.user } satisfies SessionUserResponse)
})
