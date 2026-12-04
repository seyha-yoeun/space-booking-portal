/**
 * Concept A vocabulary: the words, tones and marks for every state, shared by
 * the member app and the staff console. "Same words, same states": a member is
 * "In your seat" where staff see "Checked in", but the colour and mark match.
 *
 * Tones map to theme-aware colours (assets/css/main.css):
 *   reserved → blue, active → green, overdue → red, missed → amber, ended → grey.
 * Use `TONE` for class names; never build Tailwind classes from strings.
 */
import type {
  ActivityActor, AdminRequestStatus, BookingEventType, BookingSource, BookingStatus,
  NotificationChannel, NotificationStatus, NotificationType, PlaceType, SeatFeatures, SeatStatus, UserRole,
} from '#shared/types/api'

export type UiColor = 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'
export type StateTone = 'reserved' | 'active' | 'overdue' | 'missed' | 'ended'
/** How staff rows mark a state: hollow ring (waiting), solid dot (live), or an icon (finished). */
export type StateMark = 'ring' | 'dot' | 'check' | 'ban'

/** Class names per tone. `mark` = background for dots; `ring` = border for hollow rings; `text` = AA-safe text. */
export const TONE: Record<StateTone, { mark: string, ring: string, text: string, color: UiColor }> = {
  reserved: { mark: 'bg-state-reserved', ring: 'border-state-reserved', text: 'text-info', color: 'info' },
  active: { mark: 'bg-state-active', ring: 'border-state-active', text: 'text-success', color: 'success' },
  overdue: { mark: 'bg-state-overdue', ring: 'border-state-overdue', text: 'text-error', color: 'error' },
  missed: { mark: 'bg-state-missed', ring: 'border-state-missed', text: 'text-warning', color: 'warning' },
  ended: { mark: 'bg-state-ended', ring: 'border-state-ended', text: 'text-muted', color: 'neutral' },
}

export interface BookingStatusMeta {
  /** What the member sees. */
  member: string
  /** What staff see on chips and rows. */
  staff: string
  /** Staff list group heading. */
  group: string
  tone: StateTone
  mark: StateMark
  /** One line explaining the state, for tooltips and empty panels. */
  hint: string
}

export const BOOKING_STATUS: Record<BookingStatus, BookingStatusMeta> = {
  PENDING: { member: 'Reserved', staff: 'Reserved', group: 'Reserved', tone: 'reserved', mark: 'ring', hint: 'Seat held; not checked in yet.' },
  CHECKED_IN: { member: 'In your seat', staff: 'Checked in', group: 'Checked in', tone: 'active', mark: 'dot', hint: 'Seat in use.' },
  CHECKOUT_OVERDUE: { member: 'Check out now', staff: 'Overdue', group: 'Checkout overdue', tone: 'overdue', mark: 'dot', hint: 'Past the end time; the seat is still held.' },
  EXPIRED: { member: 'Missed', staff: 'No-show', group: 'No-show', tone: 'missed', mark: 'dot', hint: 'Not checked in within the grace period; the seat was released.' },
  COMPLETED: { member: 'Completed', staff: 'Completed', group: 'Completed', tone: 'ended', mark: 'check', hint: 'Checked out.' },
  CANCELLED: { member: 'Cancelled', staff: 'Cancelled', group: 'Cancelled', tone: 'ended', mark: 'ban', hint: 'Seat released.' },
}

/** Members see one word for any seat they cannot use; staff see the real status. */
export const SEAT_STATUS: Record<SeatStatus, { staff: string, member: string, icon: string, color: UiColor }> = {
  ACTIVE: { staff: 'Active', member: 'Free', icon: 'i-lucide-circle-check', color: 'success' },
  MAINTENANCE: { staff: 'Maintenance', member: 'Out of service', icon: 'i-lucide-wrench', color: 'warning' },
  UNAVAILABLE: { staff: 'Unavailable', member: 'Out of service', icon: 'i-lucide-circle-slash', color: 'neutral' },
}

export const PLACE_TYPE: Record<PlaceType, { label: string, icon: string }> = {
  LIBRARY: { label: 'Library', icon: 'i-lucide-library-big' },
  CAFE: { label: 'Café', icon: 'i-lucide-coffee' },
  COWORKING: { label: 'Coworking', icon: 'i-lucide-building-2' },
  OTHER: { label: 'Place', icon: 'i-lucide-map-pin' },
}

export const BOOKING_SOURCE: Record<BookingSource, string> = {
  APP: 'Member app',
  API_CLIENT: 'Partner system',
  ADMIN: 'Staff',
}

/** Timeline phrasing: "<actor> <verb> <seat>". */
export const EVENT_TYPE: Record<BookingEventType, { verb: string, label: string, icon: string }> = {
  CREATED: { verb: 'booked', label: 'Booked', icon: 'i-lucide-calendar' },
  MODIFIED: { verb: 'changed the time of', label: 'Time changed', icon: 'i-lucide-calendar-clock' },
  EXTENDED: { verb: 'extended', label: 'Extended', icon: 'i-lucide-timer' },
  CHECKED_IN: { verb: 'checked in to', label: 'Checked in', icon: 'i-lucide-log-in' },
  CHECKED_OUT: { verb: 'checked out of', label: 'Checked out', icon: 'i-lucide-log-out' },
  CANCELLED: { verb: 'cancelled', label: 'Cancelled', icon: 'i-lucide-ban' },
  EXPIRED: { verb: 'missed', label: 'Marked no-show', icon: 'i-lucide-user-x' },
  OVERDUE: { verb: 'overran', label: 'Marked checkout overdue', icon: 'i-lucide-alarm-clock' },
  OVERDUE_RESOLVED: { verb: 'resolved the overdue checkout of', label: 'Overdue resolved', icon: 'i-lucide-shield-check' },
}

export const ACTOR: Record<ActivityActor, string> = {
  SELF: 'You',
  OTHER_USER: 'Staff',
  API_CLIENT: 'Partner system',
  SYSTEM: 'Automatically',
}

/** Alert titles follow the backend's notification templates. */
export const NOTIFICATION_TYPE: Record<NotificationType, { label: string, icon: string, tone: StateTone | null }> = {
  EMAIL_VERIFY_OTP: { label: 'Email verification code', icon: 'i-lucide-mail', tone: null },
  PASSWORD_RESET_OTP: { label: 'Password reset code', icon: 'i-lucide-key-round', tone: null },
  BOOKING_CONFIRMED: { label: 'Booking confirmed', icon: 'i-lucide-calendar-check', tone: 'reserved' },
  BOOKING_CANCELLED: { label: 'Booking cancelled', icon: 'i-lucide-ban', tone: 'ended' },
  LATE_CHECKIN: { label: 'You haven’t checked in yet', icon: 'i-lucide-hourglass', tone: 'missed' },
  CHECKOUT_REMINDER: { label: 'Your booking ends soon', icon: 'i-lucide-bell', tone: 'reserved' },
  BOOKING_EXPIRED: { label: 'Booking expired, seat released', icon: 'i-lucide-user-x', tone: 'missed' },
  FORGOTTEN_CHECKOUT: { label: 'You forgot to check out', icon: 'i-lucide-alarm-clock', tone: 'overdue' },
  BOOKING_MODIFIED: { label: 'Booking time changed', icon: 'i-lucide-calendar-clock', tone: 'reserved' },
  BOOKING_EXTENDED: { label: 'Booking extended', icon: 'i-lucide-timer', tone: 'reserved' },
  CHECKED_IN: { label: 'Checked in', icon: 'i-lucide-log-in', tone: 'active' },
  CHECKED_OUT: { label: 'Checked out', icon: 'i-lucide-log-out', tone: 'ended' },
}

export const NOTIFICATION_CHANNEL: Record<NotificationChannel, { label: string, icon: string }> = {
  TELEGRAM: { label: 'Telegram', icon: 'i-lucide-send' },
  EMAIL: { label: 'Email', icon: 'i-lucide-mail' },
}

export const NOTIFICATION_STATUS: Record<NotificationStatus, { label: string, tone: StateTone }> = {
  PENDING: { label: 'Scheduled', tone: 'reserved' },
  SENT: { label: 'Sent', tone: 'active' },
  FAILED: { label: 'Failed', tone: 'overdue' },
  SKIPPED: { label: 'Skipped', tone: 'ended' },
}

export const ROLE: Record<UserRole, { label: string }> = {
  USER: { label: 'Member' },
  ADMIN: { label: 'Admin' },
  SUPER_ADMIN: { label: 'Super admin' },
}

export const ADMIN_REQUEST: Record<AdminRequestStatus, { label: string, tone: StateTone }> = {
  PENDING: { label: 'Admin request pending', tone: 'missed' },
  APPROVED: { label: 'Admin request approved', tone: 'active' },
  REJECTED: { label: 'Admin request rejected', tone: 'ended' },
}

/** Seat `features` is free-form JSON; known keys get words and icons, the rest are listed as-is. */
const FEATURE: Record<string, (v: unknown) => { key: string, label: string, short: string, icon: string } | null> = {
  power: v => (v ? { key: 'power', label: 'Power outlet', short: 'Power', icon: 'i-lucide-zap' } : null),
  window: v => (v ? { key: 'window', label: 'By a window', short: 'Window', icon: 'i-lucide-sun' } : null),
  lamp: v => (v ? { key: 'lamp', label: 'Desk lamp', short: 'Lamp', icon: 'i-lucide-lamp-desk' } : null),
  monitor: v => (v ? { key: 'monitor', label: 'Monitor', short: 'Monitor', icon: 'i-lucide-monitor' } : null),
  desk: v => (v ? { key: 'desk', label: `${capitalise(String(v))} desk`, short: `${capitalise(String(v))} desk`, icon: 'i-lucide-ruler' } : null),
  seats: v => (v ? { key: 'seats', label: `Table for ${v}`, short: `${v} seats`, icon: 'i-lucide-users' } : null),
}

export interface SeatFeature { key: string, label: string, short: string, icon: string }

export function seatFeatures(features: SeatFeatures | null | undefined): SeatFeature[] {
  if (!features) return []
  return Object.entries(features).flatMap(([key, value]) => {
    const known = FEATURE[key]
    if (known) return known(value) ?? []
    if (value === false || value === null || value === '') return []
    const label = value === true ? capitalise(key) : `${capitalise(key)}: ${value}`
    return [{ key, label, short: label, icon: 'i-lucide-dot' }]
  })
}

function capitalise(s: string): string {
  return s ? s[0]!.toUpperCase() + s.slice(1) : s
}

/** "DS" for "Dara Sok"; first two letters for single names. */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase()
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase()
}
