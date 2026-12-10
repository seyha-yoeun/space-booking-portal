/**
 * Contracts mirrored from space-booking-api (src/**\/dto/*.ts, src/common/enums).
 * Names and shapes follow the backend request and response DTOs exactly; the
 * typed client (app/api) and the development mock (server/mock) both use them.
 * Dates are ISO 8601 strings (UTC), as they arrive over JSON.
 * Checked against the backend source on 2026-12-04 (see docs/ARCHITECTURE.md).
 */

// ── Enums (src/common/enums) ──────────────────────────────────────────────
export type UserRole = 'ADMIN' | 'SUPER_ADMIN' | 'USER'
export type AssignableRole = 'USER' | 'ADMIN'
export type AdminRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type PlaceType = 'LIBRARY' | 'CAFE' | 'COWORKING' | 'OTHER'
export type SeatStatus = 'ACTIVE' | 'MAINTENANCE' | 'UNAVAILABLE'
export type BookingStatus = 'PENDING' | 'CHECKED_IN' | 'CHECKOUT_OVERDUE' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED'
export type BookingSource = 'APP' | 'API_CLIENT' | 'ADMIN'
export type AttendanceMethod = 'QR' | 'MANUAL'
export type QrPurpose = 'CHECK_IN' | 'CHECK_OUT'
export type QrMode = 'GROUP' | 'EACH'
export type BookingEventType
  = | 'CREATED' | 'MODIFIED' | 'EXTENDED' | 'CHECKED_IN' | 'CHECKED_OUT'
    | 'CANCELLED' | 'EXPIRED' | 'OVERDUE' | 'OVERDUE_RESOLVED'
export type NotificationChannel = 'EMAIL' | 'TELEGRAM'
export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED'
export type NotificationType
  = | 'EMAIL_VERIFY_OTP' | 'PASSWORD_RESET_OTP' | 'BOOKING_CONFIRMED' | 'BOOKING_CANCELLED'
    | 'LATE_CHECKIN' | 'CHECKOUT_REMINDER' | 'BOOKING_EXPIRED' | 'FORGOTTEN_CHECKOUT'
    | 'BOOKING_MODIFIED' | 'BOOKING_EXTENDED' | 'CHECKED_IN' | 'CHECKED_OUT'
export type ApiClientScope = 'places:read' | 'identities:link' | 'bookings:read' | 'bookings:write'
export type ActivityActor = 'SELF' | 'OTHER_USER' | 'API_CLIENT' | 'SYSTEM'
export type OtpPurposeName = 'EMAIL_VERIFY' | 'PASSWORD_RESET' | 'TELEGRAM_LINK' | 'EMAIL_CHANGE'
export type SortOrder = 'ASC' | 'DESC'
export type BookingListView = 'all' | 'upcoming' | 'history'
export type BookingScope = 'booking' | 'group'

// ── Shared (src/common/dto) ───────────────────────────────────────────────
export interface PageResponse<T> { items: T[], page: number, limit: number, total: number }
export interface PaginationQuery { page?: number, limit?: number }
export interface SortQuery<K extends string> { sortBy?: K, order?: SortOrder }
/**
 * Nest's default error body. `message` is an array for DTO validation errors.
 * `error` is absent when the exception was created without a message
 * (e.g. `new UnauthorizedException()` answers `{ statusCode: 401, message: 'Unauthorized' }`).
 */
export interface ApiErrorBody { statusCode: number, message: string | string[], error?: string }
export interface MessageResponse { message: string }

// ── Auth (src/auth/dto) ───────────────────────────────────────────────────
/** `roleId`: ROLE_IDS.USER registers a member; ROLE_IDS.ADMIN files an admin request (shared/domain.ts). */
export interface RegisterDto { email: string, password: string, name: string, roleId: number }
export interface LoginDto { email: string, password: string }
export interface VerifyEmailDto { email: string, otp: string }
export interface ResendOtpDto { email: string }
export interface ForgotPasswordDto { email: string }
export interface ResetPasswordDto { email: string, otp: string, newPassword: string }
export interface ChangePasswordDto { currentPassword: string, newPassword: string }
export interface AuthUserResponse { id: string, email: string, name: string, role: UserRole, emailVerifiedAt: string | null }
/**
 * What space-booking-api returns from login and refresh. Server-side only: the
 * BFF keeps both tokens in httpOnly cookies and answers the browser with
 * `SessionUserResponse`.
 */
export interface AuthSessionResponse { accessToken: string, refreshToken: string, user: AuthUserResponse }
/** BFF answer to POST /auth/login and /auth/refresh-token (tokens stay in cookies). */
export interface SessionUserResponse { user: AuthUserResponse }
export interface AdminRequestResponse { id: string, email: string, name: string, requestedAt: string | null, status: AdminRequestStatus | null }

// ── Places (src/places/dto) ───────────────────────────────────────────────
export interface PlaceResponse {
  id: string
  name: string
  type: PlaceType
  description: string | null
  address: string
  lat: number | null
  lng: number | null
  timezone: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}
export interface OpeningHour { weekday: number, openTime: string, closeTime: string, closesNextDay: boolean }
export interface Closure { date: string, reason: string | null }
export interface BookingPolicy {
  checkinGraceMinutes: number
  checkoutReminderMinutes: number
  overdueAlertMinutes: number
  minMinutes: number
  maxMinutes: number
  slotMinutes: number
  maxAdvanceDays: number
  maxActivePerUser: number
  maxExtensions: number
  modifyCutoffMinutes: number
}
export interface PlaceDetailResponse extends PlaceResponse {
  openingHours: OpeningHour[]
  /** Closures from today (place timezone) onwards. */
  closures: Closure[]
  bookingPolicy: BookingPolicy | null
}
export type PlaceSortField = 'name' | 'createdAt'
export interface PlaceQuery extends PaginationQuery, SortQuery<PlaceSortField> { type?: PlaceType, search?: string }
export interface CreatePlaceDto {
  name: string
  type: PlaceType
  description?: string
  address: string
  lat?: number
  lng?: number
  timezone?: string
  isActive?: boolean
  openingHours?: OpeningHour[]
  closures?: Closure[]
  bookingPolicy?: Partial<BookingPolicy>
}
export interface UpdatePlaceDto {
  name?: string
  type?: PlaceType
  description?: string | null
  address?: string
  lat?: number | null
  lng?: number | null
  timezone?: string
  isActive?: boolean
  /** Replaces ALL opening hours. */
  openingHours?: OpeningHour[]
  /** Replaces ALL closures. */
  closures?: Closure[]
  /** Merged into the current policy. */
  bookingPolicy?: Partial<BookingPolicy>
}

// ── Areas (src/areas/dto) ─────────────────────────────────────────────────
export interface AreaResponse {
  id: string
  placeId: string
  name: string
  floor: string | null
  description: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
}
export type AreaSortField = 'name' | 'createdAt'
export interface AreaQuery extends PaginationQuery, SortQuery<AreaSortField> {}
export interface CreateAreaDto { name: string, floor?: string, description?: string, isActive?: boolean }
export interface UpdateAreaDto { name?: string, floor?: string | null, description?: string | null, isActive?: boolean }

// ── Seats (src/seats/dto) ─────────────────────────────────────────────────
export type SeatFeatures = Record<string, boolean | number | string>
export interface SeatResponse {
  id: string
  placeId: string
  areaId: string | null
  label: string
  features: SeatFeatures
  status: SeatStatus
  createdAt: string
  updatedAt: string
}
export type SeatSortField = 'label' | 'createdAt'
export interface SeatQuery extends PaginationQuery, SortQuery<SeatSortField> {
  placeId?: string
  areaId?: string
  status?: SeatStatus
  search?: string
}
/** GET /places/:placeId/seats: the place comes from the path. */
export type PlaceSeatQuery = Omit<SeatQuery, 'placeId'>
export interface AvailableSeatsQuery extends PaginationQuery { placeId: string, areaId?: string, startAt: string, endAt: string }
/** GET /seats/:seatId/availability. Window at most 31 days. */
export interface SeatAvailabilityQuery { startAt: string, endAt: string }
export interface AvailableSeatPageResponse extends PageResponse<SeatResponse> { placeOpen: boolean }
export interface SeatAvailabilityResponse {
  seatId: string
  placeId: string
  startAt: string
  endAt: string
  available: boolean
  bookable: boolean
  placeOpen: boolean
  occupiedNow: boolean
  busy: { startAt: string, endAt: string }[]
}
export interface CreateSeatDto { label: string, areaId?: string, features?: SeatFeatures }
export interface UpdateSeatDto { label?: string, areaId?: string | null, features?: SeatFeatures }
export interface UpdateSeatStatusDto { status: SeatStatus }

// ── Bookings (src/bookings/dto) ───────────────────────────────────────────
export interface BookingSeat { id: string, label: string, placeId: string, placeName: string, timezone: string }
export interface BookingResponse {
  id: string
  groupId: string
  userId: string
  seat: BookingSeat
  status: BookingStatus
  source: BookingSource
  startAt: string
  endAt: string
  /** "2026-11-09 10:00", in the place's timezone. */
  localStartAt: string
  localEndAt: string
  checkedInAt: string | null
  checkInMethod: AttendanceMethod | null
  checkedOutAt: string | null
  checkOutMethod: AttendanceMethod | null
  cancelledAt: string | null
  cancelReason: string | null
  expiredAt: string | null
  extensionCount: number
  createdAt: string
}
export interface BookingGroupResponse { groupId: string, bookings: BookingResponse[] }
export interface BookingEventResponse {
  type: BookingEventType
  oldStartAt: string | null
  oldEndAt: string | null
  newStartAt: string | null
  newEndAt: string | null
  actorUserId: string | null
  actorSystem: boolean
  createdAt: string
}
export interface AdminBookingDetailResponse extends BookingResponse { events: BookingEventResponse[] }
export type BookingSortField = 'startAt' | 'createdAt'
export interface BookingListQuery extends PaginationQuery, SortQuery<BookingSortField> {
  status?: BookingStatus
  placeId?: string
  from?: string
  to?: string
}
export interface MyBookingsQuery extends BookingListQuery { view?: BookingListView }
export interface AdminBookingsQuery extends BookingListQuery { userId?: string, seatId?: string }
export interface CreateBookingDto { seatIds: string[], startAt: string, endAt: string }
export interface ModifyBookingDto { startAt: string, endAt: string }
export interface ExtendBookingDto { endAt: string }
export interface CancelBookingDto { reason?: string }
/** `?scope=group` applies a modify / extend / cancel to every seat booked together. */
export interface BookingScopeQuery { scope?: BookingScope }
export interface QrCodeQuery { purpose?: QrPurpose, mode?: QrMode }
/** POST /check-in/scan and /check-out/scan. */
export interface ScanQrDto { qr: string }
export interface AdminUpdateBookingStatusDto { action: 'CANCEL' | 'RESOLVE_OVERDUE', reason?: string }
export interface QrCode { bookingIds: string[], seatLabels: string[], payload: string, imageDataUrl: string, expiresAt: string }
export interface QrCodesResponse { purpose: QrPurpose, mode: QrMode, codes: QrCode[] }
export interface AttendanceResponse { action: QrPurpose, bookings: BookingResponse[] }
export interface CheckInStatusResponse {
  bookingId: string
  status: BookingStatus
  checkInOpensAt: string
  checkInClosesAt: string
  checkedInAt: string | null
  checkedOutAt: string | null
  /** CHECKED_IN only: minutes until the end (negative = past the end). */
  minutesRemaining: number | null
  nearlyTimedOut: boolean
}

// ── Users (src/users/dto) ─────────────────────────────────────────────────
export interface TelegramLink { linked: boolean, username: string | null, linkedAt: string | null }
export interface ExternalLink { system: string, memberId: string, linkedAt: string, eligible: boolean | null }
export interface LinkedAccounts { telegram: TelegramLink, external: ExternalLink[] }
export interface UserResponse {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  role: UserRole
  /** false = suspended */
  isActive: boolean
  emailVerifiedAt: string | null
  noShowCount: number
  adminRequestStatus: AdminRequestStatus | null
  createdAt: string
  updatedAt: string
  /** Set = account closed. */
  deletedAt: string | null
}
export interface FavouritePlace { id: string, name: string, bookings: number }
export interface BookingSummary {
  total: number
  upcoming: number
  active: number
  completed: number
  cancelled: number
  /** No-shows. */
  expired: number
  hoursBooked: number
  favouritePlace: FavouritePlace | null
}
export interface UserDetailResponse extends UserResponse {
  hasPassword: boolean
  googleLinked: boolean
  linkedAccounts: LinkedAccounts
  bookings: BookingSummary
}
export interface MyProfileResponse {
  id: string
  email: string
  name: string
  role: UserRole
  emailVerifiedAt: string | null
  avatarUrl: string | null
  noShowCount: number
  pendingEmail: string | null
  hasPassword: boolean
  googleLinked: boolean
  linkedAccounts: LinkedAccounts
  createdAt: string
}
export interface SessionResponse { id: string, userAgent: string | null, ip: string | null, lastActiveAt: string, expiresAt: string, current: boolean }
export interface NotificationResponse {
  id: string
  type: NotificationType
  channel: NotificationChannel
  status: NotificationStatus
  bookingId: string | null
  scheduledAt: string
  sentAt: string | null
  attempts: number
  /** Admin view only. */
  lastError?: string | null
  createdAt: string
}
export interface ActivityItem {
  id: string
  bookingId: string
  type: BookingEventType
  actor: ActivityActor
  /** false: the user acted on someone else's booking. */
  ownBooking: boolean
  placeName: string
  seatLabel: string
  createdAt: string
}
export interface UserStatsResponse {
  /** One row per role in the roles table (custom roles included), by name. */
  total: number
  byRole: { role: string, count: number }[]
  active: number
  suspended: number
  unverified: number
  deleted: number
  pendingAdminRequests: number
  newLast7Days: number
  newLast30Days: number
  topNoShows: { id: string, name: string, noShowCount: number }[]
}
export type UserSortField = 'createdAt' | 'name' | 'email'
export interface ListUsersQuery extends PaginationQuery, SortQuery<UserSortField> {
  role?: UserRole
  isActive?: boolean
  deleted?: boolean
  adminRequestStatus?: AdminRequestStatus
  q?: string
}
export interface UpdateMyProfileDto { name?: string, avatarUrl?: string | null }
/** DELETE /users/me body. `password` is required unless the account has none (Google only). */
export interface PasswordConfirmationDto { password?: string }
export interface ChangeEmailDto extends PasswordConfirmationDto { newEmail: string }
export interface ConfirmEmailChangeDto { otp: string }
export interface AdminUpdateUserDto extends UpdateMyProfileDto { resetNoShowCount?: boolean }
export interface CreateUserDto { name: string, email: string, role?: AssignableRole }
export interface ChangeRoleDto { role: AssignableRole }

// ── Roles (src/roles/dto) ─────────────────────────────────────────────────
export interface RoleResponse { id: number, name: string, createdAt: string, updatedAt: string }
export type RoleSortField = 'id' | 'name'
export interface RoleQuery extends PaginationQuery, SortQuery<RoleSortField> { search?: string }
/** Trimmed and uppercased by the API; letters, digits and underscores, 2..30 chars. */
export interface CreateRoleDto { name: string }
export interface UpdateRoleDto { name?: string }

// ── API clients (src/api-clients/dto) ─────────────────────────────────────
export interface ApiClientResponse {
  id: string
  name: string
  keyPrefix: string
  scopes: ApiClientScope[]
  isActive: boolean
  lastUsedAt: string | null
  createdAt: string
}
export interface ApiClientWithKeyResponse extends ApiClientResponse { apiKey: string }
export interface CreateApiClientDto { name: string, scopes: ApiClientScope[] }
export interface UpdateApiClientDto { name?: string, scopes?: ApiClientScope[], isActive?: boolean }
export type ApiClientSortField = 'name' | 'createdAt'
export interface ApiClientQuery extends PaginationQuery, SortQuery<ApiClientSortField> {}

// ── Telegram (src/telegram/dto) ───────────────────────────────────────────
export interface TelegramLinkResponse { url: string, expiresAt: string }
export interface TelegramStatusResponse { linked: boolean, username: string | null, linkedAt: string | null }

// ── Library / LMS (src/integrations/library/dto) ──────────────────────────
export interface LibraryLinkResponse { system: string, memberId: string, linkedAt: string, eligible: boolean | null }
/** POST /integrations/library/my-link: the one-time code from the LMS (16..64 chars). */
export interface ConfirmLibraryLinkDto { code: string }
export interface LibraryResyncResponse { result: 'applied' | 'stale' | 'rejected', code?: string, cancelledBookings?: number }
