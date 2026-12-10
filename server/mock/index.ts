/**
 * Development mock of space-booking-api, answered in-process. Only
 * server/utils/upstream.ts imports this module (dynamically, in mock mode),
 * so it never reaches the browser bundle or the live code path.
 * State is in memory and resets when the server restarts.
 */
import { runJobs } from './bookings-core'
import { Router } from './router'
import type { MockRequest, MockResponse } from './router'
import { registerAdminRoutes } from './routes/admin'
import { registerAuthRoutes } from './routes/auth'
import { registerBookingRoutes } from './routes/bookings'
import { registerCatalogRoutes } from './routes/catalog'
import { registerMeRoutes } from './routes/me'

export type { MockRequest, MockResponse }
export { MOCK_OTP } from './routes/auth'
export { LMS_LINK_CODE, MEMBER_PASSWORD, PERSONAS } from './seed'

const router = new Router()
registerAuthRoutes(router)
registerMeRoutes(router)
registerCatalogRoutes(router)
registerBookingRoutes(router)
registerAdminRoutes(router)

/** One request, as the real API would answer it: `{ status, data, headers }`. */
export async function handleMockRequest(req: MockRequest): Promise<MockResponse> {
  // The backend's scheduled jobs run every minute; here they catch up lazily.
  runJobs()
  return router.handle(req)
}
