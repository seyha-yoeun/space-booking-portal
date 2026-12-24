/**
 * The staff bookings console's vocabulary of views, groups and live notes.
 * Pure functions of a booking, the place's policy and the current time; the
 * rules come from space-booking-api (booking-rules.service.ts check-in window,
 * the expire-bookings and overdue-checkouts jobs).
 */
import type { BookingPolicy, BookingResponse, BookingStatus } from '#shared/types/api'
import { CHECKIN_EARLY_MINUTES } from '#shared/domain'

export type BookingsView = 'today' | 'attention' | 'upcoming' | 'all'
export const BOOKINGS_VIEWS: BookingsView[] = ['today', 'attention', 'upcoming', 'all']

export type GroupKey = 'overdue' | 'late' | 'checkedIn' | 'reserved' | 'noShow' | 'completed' | 'cancelled'

export interface GroupDef {
  key: GroupKey
  status: BookingStatus
  title: string
  /** Overrides the status's own tone and mark (the derived "Not checked in yet"). */
  tone?: StateTone
  mark?: StateMark
  /** Action groups start open, finished ones collapsed. */
  open: boolean
  order: 'ASC' | 'DESC'
}

/** In the order staff work through them. */
export const GROUPS: GroupDef[] = [
  { key: 'overdue', status: 'CHECKOUT_OVERDUE', title: BOOKING_STATUS.CHECKOUT_OVERDUE.group, open: true, order: 'ASC' },
  { key: 'late', status: 'PENDING', title: 'Not checked in yet', tone: 'missed', mark: 'ring', open: true, order: 'ASC' },
  { key: 'checkedIn', status: 'CHECKED_IN', title: BOOKING_STATUS.CHECKED_IN.group, open: true, order: 'ASC' },
  { key: 'reserved', status: 'PENDING', title: BOOKING_STATUS.PENDING.group, open: true, order: 'ASC' },
  { key: 'noShow', status: 'EXPIRED', title: BOOKING_STATUS.EXPIRED.group, open: false, order: 'DESC' },
  { key: 'completed', status: 'COMPLETED', title: BOOKING_STATUS.COMPLETED.group, open: false, order: 'DESC' },
  { key: 'cancelled', status: 'CANCELLED', title: BOOKING_STATUS.CANCELLED.group, open: false, order: 'DESC' },
]

export const VIEW_GROUPS: Record<Exclude<BookingsView, 'all'>, GroupKey[]> = {
  today: GROUPS.map(g => g.key),
  attention: ['overdue', 'late'],
  upcoming: ['reserved'],
}

export const VIEW_LABEL: Record<BookingsView, string> = {
  today: 'Today',
  attention: 'Needs attention',
  upcoming: 'Upcoming',
  all: 'All',
}

/** Filters as they live in the URL (`?date&place&status&member&seat`). */
export interface BookingFilters {
  date?: string
  place?: string
  status?: BookingStatus
  member?: string
  seat?: string
}

const pad = (n: number) => String(n).padStart(2, '0')

/** The viewer's local calendar day, 'YYYY-MM-DD'. */
export function todayKey(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/** [local midnight, next local midnight) of a viewer-local day, as UTC ISO. */
export function dayRange(key: string): { from: string, to: string } {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return { from: new Date(y, m - 1, d).toISOString(), to: new Date(y, m - 1, d + 1).toISOString() }
}

export function isDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number) as [number, number, number]
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

const dayFormats = new Map<string, Intl.DateTimeFormat>()

/** "Fri 4 Dec" (no comma, as on the boards) in `tz`, or the viewer's zone. */
export function shortDay(at: Date | string, tz?: string): string {
  const key = tz ?? ''
  let f = dayFormats.get(key)
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(tz ? { timeZone: tz } : {}) })
    dayFormats.set(key, f)
  }
  const p = Object.fromEntries(f.formatToParts(new Date(at)).map(x => [x.type, x.value]))
  return `${p.weekday} ${p.day} ${p.month}`
}

/** "Today", "Tomorrow", "Yesterday" or "Fri 4 Dec", in the place's timezone. */
export function relativeDay(at: Date | string, tz: string, now: Date): string {
  const label = fmtDay(at, tz, now)
  return ['Today', 'Tomorrow', 'Yesterday'].includes(label) ? label : shortDay(at, tz)
}

/** "Fri 4 Dec" for a viewer-local day key. */
export function dayLabel(key: string): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return shortDay(new Date(y, m - 1, d))
}

/** The derived state "Not checked in yet": reserved and the start has passed. */
export function isLate(b: Pick<BookingResponse, 'status' | 'startAt'>, now: Date): boolean {
  return b.status === 'PENDING' && new Date(b.startAt).getTime() <= now.getTime()
}

/** QR check-in opens CHECKIN_EARLY_MINUTES before the start. */
export function checkInOpens(b: Pick<BookingResponse, 'startAt'>): Date {
  return new Date(new Date(b.startAt).getTime() - CHECKIN_EARLY_MINUTES * MINUTE)
}

/** After start + grace the expire job turns the booking into a no-show. */
export function checkInCloses(b: Pick<BookingResponse, 'startAt'>, policy: BookingPolicy): Date {
  return new Date(new Date(b.startAt).getTime() + policy.checkinGraceMinutes * MINUTE)
}

/** The overdue-checkouts job flags a booking at end + overdue_alert_minutes. */
export function overdueSince(b: Pick<BookingResponse, 'endAt'>, policy: BookingPolicy): Date {
  return new Date(new Date(b.endAt).getTime() + policy.overdueAlertMinutes * MINUTE)
}

export function markOf(b: Pick<BookingResponse, 'status' | 'startAt'>, now: Date): { tone?: StateTone, mark?: StateMark } {
  return isLate(b, now) ? { tone: 'missed', mark: 'ring' } : {}
}

export const METHOD_WORD: Record<'QR' | 'MANUAL', string> = { QR: 'QR', MANUAL: 'by staff' }

/** Ending within this many minutes reads "Ends in …" instead of "In since …". */
const ENDING_SOON_MINUTES = 30

export interface LiveNote {
  text: string
  /** Coloured only for states that need action. */
  tone: StateTone | null
}

/** The row's one-line status: "Overdue 34 min", "Late · closes 19:15", "Ends in 26 min"… */
export function liveNote(b: BookingResponse, now: Date, policy: BookingPolicy): LiveNote {
  const tz = b.seat.timezone
  const t = now.getTime()
  const start = new Date(b.startAt).getTime()
  const end = new Date(b.endAt).getTime()
  switch (b.status) {
    case 'CHECKOUT_OVERDUE': {
      const late = minutesBetween(overdueSince(b, policy), now)
      return { text: late >= 1 ? `Overdue ${fmtDuration(late)}` : 'Overdue', tone: 'overdue' }
    }
    case 'PENDING': {
      if (start <= t) return { text: `Late · closes ${fmtTime(checkInCloses(b, policy), tz)}`, tone: 'missed' }
      const opens = checkInOpens(b)
      if (opens.getTime() <= t) return { text: `Check-in open · starts in ${fmtDuration(minutesBetween(now, b.startAt))}`, tone: null }
      // The day is in the time column (or the date filter); the note gives the time.
      return { text: `Check-in opens ${fmtTime(opens, tz)}`, tone: null }
    }
    case 'CHECKED_IN': {
      if (end <= t) return { text: `Ended ${fmtDuration(minutesBetween(b.endAt, now))} ago · not out`, tone: null }
      const left = minutesBetween(now, b.endAt)
      if (left <= ENDING_SOON_MINUTES) return { text: `Ends in ${fmtDuration(Math.max(left, 1))}`, tone: null }
      const since = b.checkedInAt ? `In since ${fmtTime(b.checkedInAt, tz)}` : 'In'
      return { text: b.checkInMethod ? `${since} · ${METHOD_WORD[b.checkInMethod]}` : since, tone: null }
    }
    case 'EXPIRED':
      return { text: `Released ${fmtTime(b.expiredAt ?? checkInCloses(b, policy), tz)}`, tone: null }
    case 'COMPLETED': {
      if (!b.checkedOutAt) return { text: 'Completed', tone: null }
      const out = `Out ${fmtTime(b.checkedOutAt, tz)}`
      return { text: b.checkOutMethod ? `${out} · ${METHOD_WORD[b.checkOutMethod]}` : out, tone: null }
    }
    case 'CANCELLED': {
      const when = b.cancelledAt ? `Cancelled ${fmtTime(b.cancelledAt, tz)}` : 'Cancelled'
      return { text: b.cancelReason ? `${when} · ${b.cancelReason}` : when, tone: null }
    }
  }
}

/** Compact age for the right-hand column: "now", "12 min", "5 h", "3 d", "2 mo". */
export function ageLabel(at: string, now: Date): string {
  const min = Math.max(0, minutesBetween(at, now))
  if (min < 1) return 'now'
  if (min < 60) return `${Math.floor(min)} min`
  if (min < 48 * 60) return `${Math.floor(min / 60)} h`
  if (min < 60 * 24 * 60) return `${Math.floor(min / (60 * 24))} d`
  return `${Math.floor(min / (60 * 24 * 30))} mo`
}

/** "4E7C2A19": the first block of the id, as staff read it out. */
export function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase()
}

export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] || 'The member'
}
