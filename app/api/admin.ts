/** Staff console (ADMIN; SUPER_ADMIN passes every ADMIN route). */
import type {
  ActivityItem, AdminBookingDetailResponse, AdminBookingsQuery, AdminUpdateBookingStatusDto, AdminUpdateUserDto,
  ApiClientQuery, ApiClientResponse, ApiClientScope, ApiClientWithKeyResponse, AreaResponse, AssignableRole,
  AttendanceResponse, BookingResponse, CreateAreaDto, CreatePlaceDto, CreateSeatDto, CreateUserDto, LibraryResyncResponse,
  ListUsersQuery, NotificationResponse, PageResponse, PaginationQuery, PlaceDetailResponse, RoleQuery, RoleResponse,
  SeatResponse, SeatStatus, SessionResponse, UpdateApiClientDto, UpdateAreaDto, UpdatePlaceDto, UpdateSeatDto,
  UserDetailResponse, UserResponse, UserStatsResponse,
} from '#shared/types/api'
import { request, requestVoid, seg } from './http'

/** /admin/places. Partner-managed (LMS) places refuse edits to partner fields with 409. */
export const adminPlacesApi = {
  /** POST /admin/places (+ default booking policy). */
  create: (dto: CreatePlaceDto) => request<PlaceDetailResponse>('POST', '/admin/places', { body: dto }),
  /** PATCH /admin/places/:placeId: openingHours / closures replace; bookingPolicy merges. May cancel bookings it makes impossible. */
  update: (placeId: string, dto: UpdatePlaceDto) => request<PlaceDetailResponse>('PATCH', `/admin/places/${seg(placeId)}`, { body: dto }),
  /** DELETE /admin/places/:placeId (204, soft delete; its pending bookings are cancelled). */
  remove: (placeId: string) => requestVoid('DELETE', `/admin/places/${seg(placeId)}`),
}

export const adminAreasApi = {
  /** POST /admin/places/:placeId/areas (409 name taken). */
  create: (placeId: string, dto: CreateAreaDto) => request<AreaResponse>('POST', `/admin/places/${seg(placeId)}/areas`, { body: dto }),
  /** PATCH /admin/areas/:areaId */
  update: (areaId: string, dto: UpdateAreaDto) => request<AreaResponse>('PATCH', `/admin/areas/${seg(areaId)}`, { body: dto }),
  /** DELETE /admin/areas/:areaId (204; 409 while seats are assigned). */
  remove: (areaId: string) => requestVoid('DELETE', `/admin/areas/${seg(areaId)}`),
}

export const adminSeatsApi = {
  /** POST /admin/places/:placeId/seats (409 label taken). */
  create: (placeId: string, dto: CreateSeatDto) => request<SeatResponse>('POST', `/admin/places/${seg(placeId)}/seats`, { body: dto }),
  /** PATCH /admin/seats/:seatId: label, area (null clears), features. */
  update: (seatId: string, dto: UpdateSeatDto) => request<SeatResponse>('PATCH', `/admin/seats/${seg(seatId)}`, { body: dto }),
  /** PATCH /admin/seats/:seatId/status: MAINTENANCE / UNAVAILABLE cancel the seat's pending bookings. */
  setStatus: (seatId: string, status: SeatStatus) => request<SeatResponse>('PATCH', `/admin/seats/${seg(seatId)}/status`, { body: { status } }),
  /** DELETE /admin/seats/:seatId (204; 409 while someone is in the seat). */
  remove: (seatId: string) => requestVoid('DELETE', `/admin/seats/${seg(seatId)}`),
}

export const adminBookingsApi = {
  /** GET /admin/bookings: `status`, `userId`, `seatId`, `placeId`, `from`, `to`; latest start first. */
  list: (q: AdminBookingsQuery = {}) => request<PageResponse<BookingResponse>>('GET', '/admin/bookings', { query: q }),
  /** GET /admin/bookings/:bookingId: with its event history. */
  get: (bookingId: string) => request<AdminBookingDetailResponse>('GET', `/admin/bookings/${seg(bookingId)}`),
  /** PATCH /admin/bookings/:bookingId/status: CANCEL (reserved, no cutoff) or RESOLVE_OVERDUE. */
  updateStatus: (bookingId: string, dto: AdminUpdateBookingStatusDto) =>
    request<BookingResponse>('PATCH', `/admin/bookings/${seg(bookingId)}/status`, { body: dto }),
  /** POST /admin/bookings/:bookingId/check-in: manual, no QR, no time window. */
  checkIn: (bookingId: string) => request<AttendanceResponse>('POST', `/admin/bookings/${seg(bookingId)}/check-in`),
  /** POST /admin/bookings/:bookingId/check-out: also closes a forgotten checkout. */
  checkOut: (bookingId: string) => request<AttendanceResponse>('POST', `/admin/bookings/${seg(bookingId)}/check-out`),
}

/** /admin/users. Policy: ADMIN acts on USERs; SUPER_ADMIN on USERs and ADMINs; nobody on a SUPER_ADMIN or themselves (403). */
export const adminUsersApi = {
  /** GET /admin/users/stats */
  stats: () => request<UserStatsResponse>('GET', '/admin/users/stats'),
  /** GET /admin/users: `role`, `isActive`, `deleted`, `adminRequestStatus`, `q`; newest first. */
  list: (q: ListUsersQuery = {}) => request<PageResponse<UserResponse>>('GET', '/admin/users', { query: q }),
  /** GET /admin/users/:userId: with sign-in methods, links and booking stats. */
  get: (userId: string) => request<UserDetailResponse>('GET', `/admin/users/${seg(userId)}`),
  /** POST /admin/users: verified account; the user sets a password with a reset code. ADMIN only by a SUPER_ADMIN. */
  create: (dto: CreateUserDto) => request<UserResponse>('POST', '/admin/users', { body: dto }),
  /** PATCH /admin/users/:userId: name, avatar, resetNoShowCount (409 if closed). */
  update: (userId: string, dto: AdminUpdateUserDto) => request<UserResponse>('PATCH', `/admin/users/${seg(userId)}`, { body: dto }),
  /** PATCH /admin/users/:userId/role (SUPER_ADMIN): signs the user out everywhere. */
  changeRole: (userId: string, role: AssignableRole) => request<UserResponse>('PATCH', `/admin/users/${seg(userId)}/role`, { body: { role } }),
  /** POST /admin/users/:userId/suspend (204): login and refresh refused, sessions revoked. */
  suspend: (userId: string) => requestVoid('POST', `/admin/users/${seg(userId)}/suspend`),
  /** POST /admin/users/:userId/reactivate (204) */
  reactivate: (userId: string) => requestVoid('POST', `/admin/users/${seg(userId)}/reactivate`),
  /** DELETE /admin/users/:userId (204): close; 409 while the user has a seat in use. */
  close: (userId: string) => requestVoid('DELETE', `/admin/users/${seg(userId)}`),
  /** POST /admin/users/:userId/restore (204) */
  restore: (userId: string) => requestVoid('POST', `/admin/users/${seg(userId)}/restore`),
  /** POST /admin/users/:userId/verify-email (204) */
  verifyEmail: (userId: string) => requestVoid('POST', `/admin/users/${seg(userId)}/verify-email`),
  /** GET /admin/users/:userId/sessions */
  sessions: (userId: string) => request<SessionResponse[]>('GET', `/admin/users/${seg(userId)}/sessions`),
  /** POST /admin/users/:userId/revoke-sessions (204): sign out everywhere without suspending. */
  revokeSessions: (userId: string) => requestVoid('POST', `/admin/users/${seg(userId)}/revoke-sessions`),
  /** GET /admin/users/:userId/notifications: includes delivery errors (`lastError`). */
  notifications: (userId: string, q: PaginationQuery = {}) =>
    request<PageResponse<NotificationResponse>>('GET', `/admin/users/${seg(userId)}/notifications`, { query: q }),
  /** GET /admin/users/:userId/activity */
  activity: (userId: string, q: PaginationQuery = {}) =>
    request<PageResponse<ActivityItem>>('GET', `/admin/users/${seg(userId)}/activity`, { query: q }),
}

/** /admin/roles. ADMIN, SUPER_ADMIN and USER cannot be renamed or deleted (409). */
export const rolesApi = {
  /** GET /admin/roles */
  list: (q: RoleQuery = {}) => request<PageResponse<RoleResponse>>('GET', '/admin/roles', { query: q }),
  /** GET /admin/roles/:id */
  get: (id: number) => request<RoleResponse>('GET', `/admin/roles/${seg(id)}`),
  /** POST /admin/roles: the name is trimmed and uppercased. */
  create: (name: string) => request<RoleResponse>('POST', '/admin/roles', { body: { name } }),
  /** PATCH /admin/roles/:id */
  rename: (id: number, name: string) => request<RoleResponse>('PATCH', `/admin/roles/${seg(id)}`, { body: { name } }),
  /** DELETE /admin/roles/:id (204) */
  remove: (id: number) => requestVoid('DELETE', `/admin/roles/${seg(id)}`),
}

/** /admin/api-clients: partner keys. The full key is returned only by create and rotate. */
export const apiClientsApi = {
  /** GET /admin/api-clients */
  list: (q: ApiClientQuery = {}) => request<PageResponse<ApiClientResponse>>('GET', '/admin/api-clients', { query: q }),
  /** GET /admin/api-clients/:clientId */
  get: (id: string) => request<ApiClientResponse>('GET', `/admin/api-clients/${seg(id)}`),
  /** POST /admin/api-clients: returns `apiKey` once (409 duplicate name). */
  create: (name: string, scopes: ApiClientScope[]) => request<ApiClientWithKeyResponse>('POST', '/admin/api-clients', { body: { name, scopes } }),
  /** PATCH /admin/api-clients/:clientId: rename, scopes, isActive. */
  update: (id: string, dto: UpdateApiClientDto) => request<ApiClientResponse>('PATCH', `/admin/api-clients/${seg(id)}`, { body: dto }),
  /** POST /admin/api-clients/:clientId/rotate-key: new key once; the old one stops working at once. */
  rotate: (id: string) => request<ApiClientWithKeyResponse>('POST', `/admin/api-clients/${seg(id)}/rotate-key`),
}

export const libraryAdminApi = {
  /** POST /admin/integrations/library/places/:placeId/resync (`placeId` is the LMS id; 404 unknown, 503 LMS not configured). */
  resync: (lmsPlaceId: string) => request<LibraryResyncResponse>('POST', `/admin/integrations/library/places/${seg(lmsPlaceId)}/resync`),
}
