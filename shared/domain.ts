/**
 * Domain rules mirrored from space-booking-api. No UI concerns here: this file
 * is imported by the app and by the server (BFF + development mock).
 * Sources: src/common/enums, src/bookings/domain, src/configuration/booking.config.ts,
 * src/places/dto/booking-policy.dto.ts, src/database/migrations/*SeedRoles.ts.
 */
import type { ApiClientScope, BookingPolicy, BookingStatus, SeatStatus } from './types/api'

export const BOOKING_STATUSES: BookingStatus[] = ['PENDING', 'CHECKED_IN', 'CHECKOUT_OVERDUE', 'COMPLETED', 'CANCELLED', 'EXPIRED']
/** Statuses that hold the seat (the no_double_booking exclusion constraint). */
export const SEAT_HOLDING: BookingStatus[] = ['PENDING', 'CHECKED_IN', 'CHECKOUT_OVERDUE']
/** Counted against booking_policies.max_active_per_user. */
export const ACTIVE_STATUSES: BookingStatus[] = ['PENDING', 'CHECKED_IN']
export const FINISHED_STATUSES: BookingStatus[] = ['COMPLETED', 'CANCELLED', 'EXPIRED']

export const SEAT_STATUSES: SeatStatus[] = ['ACTIVE', 'MAINTENANCE', 'UNAVAILABLE']

/** Seeded role ids (migrations SeedRoles). Registering with ADMIN creates a pending admin request. */
export const ROLE_IDS = { ADMIN: 1, USER: 2 } as const
/** Built-in role names that cannot be renamed or deleted. */
export const PROTECTED_ROLES = ['ADMIN', 'SUPER_ADMIN', 'USER']

export const MAX_SEATS_PER_BOOKING = 10
/** QR_CHECKIN_EARLY_MINUTES default: check-in opens this long before the start. */
export const CHECKIN_EARLY_MINUTES = 15

export const DEFAULT_POLICY: BookingPolicy = {
  checkinGraceMinutes: 15,
  checkoutReminderMinutes: 15,
  overdueAlertMinutes: 15,
  minMinutes: 30,
  maxMinutes: 240,
  slotMinutes: 15,
  maxAdvanceDays: 7,
  maxActivePerUser: 1,
  maxExtensions: 2,
  modifyCutoffMinutes: 30,
}

export const API_CLIENT_SCOPES: { value: ApiClientScope, description: string, live: boolean }[] = [
  { value: 'places:read', description: 'Read LMS place sync status', live: true },
  { value: 'identities:link', description: 'Start and remove member account links', live: true },
  { value: 'bookings:read', description: 'Reserved for phase 3; no route accepts it yet', live: false },
  { value: 'bookings:write', description: 'Reserved for phase 3; no route accepts it yet', live: false },
]

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
