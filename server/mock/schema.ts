/**
 * In-memory tables. Each row mirrors a table in the backend's docs/erd.md,
 * including the internal columns the API never returns (password, deletedAt,
 * token hashes, external ids), so handlers can enforce the same rules and
 * strip the same fields.
 */
import type {
  AdminRequestStatus, ApiClientScope, AttendanceMethod, BookingEventType, BookingPolicy, BookingSource,
  BookingStatus, Closure, NotificationChannel, NotificationStatus, NotificationType, OpeningHour,
  PlaceType, QrPurpose, SeatFeatures, SeatStatus, UserRole,
} from '#shared/types/api'

export interface RoleRow { id: number, name: string, createdAt: string, updatedAt: string }

export interface UserRow {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  role: UserRole
  isActive: boolean
  emailVerifiedAt: string | null
  noShowCount: number
  adminRequestStatus: AdminRequestStatus | null
  adminRequestedAt: string | null
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  /** Plain text only because this is a development mock; the API stores a bcrypt hash. */
  password: string | null
  googleLinked: boolean
  pendingEmail: string | null
}

export interface PlaceRow {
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
  deletedAt: string | null
  openingHours: OpeningHour[]
  closures: Closure[]
  policy: BookingPolicy
  /** Partner-managed place (LMS). Not exposed by PlaceResponseDto. */
  externalSystem: string | null
  externalId: string | null
}

export interface AreaRow {
  id: string
  placeId: string
  name: string
  floor: string | null
  description: string | null
  isActive: boolean
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export interface SeatRow {
  id: string
  placeId: string
  areaId: string | null
  label: string
  features: SeatFeatures
  status: SeatStatus
  createdAt: string
  updatedAt: string
  deletedAt: string | null
}

export interface BookingRow {
  id: string
  groupId: string
  userId: string
  seatId: string
  status: BookingStatus
  source: BookingSource
  startAt: string
  endAt: string
  checkedInAt: string | null
  checkInMethod: AttendanceMethod | null
  checkedOutAt: string | null
  checkOutMethod: AttendanceMethod | null
  cancelledAt: string | null
  cancelledBy: string | null
  cancelReason: string | null
  expiredAt: string | null
  extensionCount: number
  createdAt: string
  idempotencyKey: string | null
}

export interface BookingEventRow {
  id: string
  bookingId: string
  type: BookingEventType
  oldStartAt: string | null
  oldEndAt: string | null
  newStartAt: string | null
  newEndAt: string | null
  actorUserId: string | null
  actorSystem: boolean
  createdAt: string
}

export interface NotificationRow {
  id: string
  userId: string
  bookingId: string | null
  type: NotificationType
  channel: NotificationChannel
  status: NotificationStatus
  scheduledAt: string
  sentAt: string | null
  attempts: number
  lastError: string | null
  createdAt: string
}

/** One refresh token = one session; its id is the access token's `sid`. */
export interface SessionRow {
  id: string
  userId: string
  /**
   * The opaque refresh token. The API stores only its sha256; the mock keeps
   * it as is (in memory, development only). null for seeded sessions on other devices.
   */
  refreshToken: string | null
  userAgent: string | null
  ip: string | null
  /** When this token was issued (sign-in or last refresh on that device). */
  createdAt: string
  expiresAt: string
  revokedAt: string | null
  /** Set when the token was rotated; re-presenting it later is a replay. */
  replacedById: string | null
}

/** One row per booking, like booking_qr_tokens; a GROUP code shares its payload across rows. */
export interface QrTokenRow {
  id: string
  payload: string
  bookingId: string
  purpose: QrPurpose
  expiresAt: string
  usedAt: string | null
  revokedAt: string | null
}

export interface TelegramRow { userId: string, username: string, linkedAt: string }
export interface TelegramLinkCodeRow { userId: string, code: string, createdAt: string, expiresAt: string }
export interface ExternalLinkRow { userId: string, system: string, memberId: string, linkedAt: string, eligible: boolean | null }
export interface LmsLinkCodeRow { code: string, memberId: string, expiresAt: string, usedAt: string | null }

export interface ApiClientRow {
  id: string
  name: string
  keyPrefix: string
  scopes: ApiClientScope[]
  isActive: boolean
  lastUsedAt: string | null
  createdAt: string
  env: 'live' | 'test'
}

export interface LmsPlaceRow { lmsId: string, placeId: string, revision: number, outcome: 'applied' | 'stale' | 'rejected', code?: string }

export interface Db {
  roles: RoleRow[]
  users: UserRow[]
  places: PlaceRow[]
  areas: AreaRow[]
  seats: SeatRow[]
  bookings: BookingRow[]
  events: BookingEventRow[]
  notifications: NotificationRow[]
  sessions: SessionRow[]
  qrTokens: QrTokenRow[]
  telegram: TelegramRow[]
  telegramCodes: TelegramLinkCodeRow[]
  externalLinks: ExternalLinkRow[]
  lmsCodes: LmsLinkCodeRow[]
  apiClients: ApiClientRow[]
  /** LMS places the resync endpoint knows (by LMS id) and their last outcome. */
  lmsPlaces: LmsPlaceRow[]
}
