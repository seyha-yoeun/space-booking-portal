/**
 * The typed client for space-booking-api, through the BFF at /api/v1.
 *
 *   import { api } from '~/api'
 *   const page = await api.places.list({ search: 'library' })
 *
 * One method per backend endpoint, grouped like the backend's controllers.
 * Every call rejects with ApiError (app/utils/api-error.ts); show it with
 * `errorMessage(e)`, or let useLoader / useAction do that. Sign-in state lives
 * in `useSession()`; do not call api.auth.login/logout directly from pages.
 */
import { adminAreasApi, adminBookingsApi, adminPlacesApi, adminSeatsApi, adminUsersApi, apiClientsApi, libraryAdminApi, rolesApi } from './admin'
import { authApi } from './auth'
import { attendanceApi, bookingsApi } from './bookings'
import { placesApi, seatsApi } from './catalog'
import { libraryLinkApi } from './library-link'
import { meApi } from './me'
import { telegramApi } from './telegram'

export const api = {
  auth: authApi,
  me: meApi,
  telegram: telegramApi,
  libraryLink: libraryLinkApi,
  places: placesApi,
  seats: seatsApi,
  bookings: bookingsApi,
  attendance: attendanceApi,
  admin: {
    places: adminPlacesApi,
    areas: adminAreasApi,
    seats: adminSeatsApi,
    bookings: adminBookingsApi,
    users: adminUsersApi,
    roles: rolesApi,
    apiClients: apiClientsApi,
    library: libraryAdminApi,
  },
}

export type Api = typeof api
export { ApiError, errorMessage, isApiError } from '~/utils/api-error'
