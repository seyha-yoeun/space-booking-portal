/**
 * Helpers for the member's bookings list and pass. Not a component: the
 * leading dash keeps Nuxt from registering this file (ignorePrefix).
 *
 * Pure functions over the API types; `now` and the place's policy come in.
 * The rules mirror space-booking-api:
 *  - booking-rules.service.ts: modify / cancel only while PENDING and not after
 *    start − modifyCutoffMinutes; extend while PENDING or CHECKED_IN, before
 *    the end, extensionCount < maxExtensions, total ≤ maxMinutes, inside hours.
 *  - attendance.service.ts: check-in from start − 15 min to start + grace.
 */
import type { ActivityItem, BookingPolicy, BookingResponse, BookingStatus, PlaceDetailResponse } from '#shared/types/api'
import { CHECKIN_EARLY_MINUTES, DEFAULT_POLICY } from '#shared/domain'

// ── Grouping ─────────────────────────────────────────────────────────────

/** Seats booked together (same group, status and time), shown as one row or one pass. */
export interface BookingGroup {
  key: string
  /** The seat the row opens (first by label). */
  primary: BookingResponse
  bookings: BookingResponse[]
  labels: string[]
}

const byLabel = (a: BookingResponse, b: BookingResponse) =>
  a.seat.label.localeCompare(b.seat.label, 'en', { numeric: true })

/** Seats of one booking that still move together: a seat cancelled or moved alone gets its own row. */
export function groupBookings(list: BookingResponse[]): BookingGroup[] {
  const groups = new Map<string, BookingResponse[]>()
  for (const b of list) {
    const key = `${b.groupId}|${b.status}|${b.startAt}|${b.endAt}`
    const rows = groups.get(key)
    if (rows) rows.push(b)
    else groups.set(key, [b])
  }
  return [...groups].map(([key, rows]) => {
    const sorted = [...rows].sort(byLabel)
    return { key, primary: sorted[0]!, bookings: sorted, labels: sorted.map(b => b.seat.label) }
  })
}

/** The seats on the same pass as `booking`, from its group siblings. */
export function togetherWith(booking: BookingResponse, group: BookingResponse[]): BookingResponse[] {
  const same = group.filter(b => b.status === booking.status && b.startAt === booking.startAt && b.endAt === booking.endAt)
  if (!same.some(b => b.id === booking.id)) same.push(booking)
  return same.sort(byLabel)
}

export function policyOf(place: PlaceDetailResponse | null | undefined): BookingPolicy {
  return place?.bookingPolicy ?? DEFAULT_POLICY
}

// ── State over time ──────────────────────────────────────────────────────

export interface CheckInWindow { opensAt: number, closesAt: number }

export function checkInWindow(b: BookingResponse, policy: BookingPolicy): CheckInWindow {
  const start = Date.parse(b.startAt)
  return { opensAt: start - CHECKIN_EARLY_MINUTES * MINUTE, closesAt: start + policy.checkinGraceMinutes * MINUTE }
}

/**
 * Where a booking is right now, for the member:
 * upcoming → checkin → (late) → in → (ended) → overdue → completed;
 * cancelled and expired are final.
 */
export type Phase = 'upcoming' | 'checkin' | 'late' | 'in' | 'ended' | 'overdue' | 'completed' | 'cancelled' | 'expired'

export function phaseOf(status: BookingStatus, endAt: string, window: CheckInWindow, now: number): Phase {
  switch (status) {
    case 'PENDING':
      if (now < window.opensAt) return 'upcoming'
      return now < window.closesAt ? 'checkin' : 'late'
    case 'CHECKED_IN':
      return now < Date.parse(endAt) ? 'in' : 'ended'
    case 'CHECKOUT_OVERDUE':
      return 'overdue'
    case 'COMPLETED':
      return 'completed'
    case 'CANCELLED':
      return 'cancelled'
    default:
      return 'expired'
  }
}

/** Phases where the member should act now; these rows go first. */
export const ACTION_PHASES: Phase[] = ['overdue', 'ended', 'checkin']

// ── What comes first ─────────────────────────────────────────────────────

/**
 * Urgency, most urgent first: 0 check out now (overdue or ended), 1 in your
 * seat, 2 check in now, 3 check-in just closed (being released), 4 later
 * today, 5 a later day. Ranks below `LATER_RANK` happen now.
 */
export function urgencyOf(b: BookingResponse, policy: BookingPolicy, now: number): number {
  switch (phaseOf(b.status, b.endAt, checkInWindow(b, policy), now)) {
    case 'overdue':
    case 'ended':
      return 0
    case 'in':
      return 1
    case 'checkin':
      return 2
    case 'late':
      return 3
    case 'upcoming':
      return localDateKey(b.startAt, b.seat.timezone) === localDateKey(now, b.seat.timezone) ? 4 : 5
    default:
      return 6
  }
}

/** The first rank of the "Later" section (later today, then later days). */
export const LATER_RANK = 4

export interface UrgentOrder {
  /** Keys of what happens now (check out, in your seat, check in), most urgent first. */
  now: string[]
  /** Keys of the rest, by start time. */
  later: string[]
}

/** Upcoming groups split into Now and Later, each most urgent first, then by start and seat. */
export function urgentOrder(groups: BookingGroup[], policyFor: (placeId: string) => BookingPolicy, now: number): UrgentOrder {
  const ranked = groups.map((g) => {
    const b = g.primary
    return { key: g.key, rank: urgencyOf(b, policyFor(b.seat.placeId), now), at: Date.parse(b.startAt), end: Date.parse(b.endAt), label: b.seat.label }
  })
  ranked.sort((a, b) => a.rank - b.rank
    || (a.rank === 0 ? a.end - b.end : a.at - b.at)
    || a.label.localeCompare(b.label, 'en', { numeric: true }))
  return {
    now: ranked.filter(r => r.rank < LATER_RANK).map(r => r.key),
    later: ranked.filter(r => r.rank >= LATER_RANK).map(r => r.key),
  }
}

/** The single most urgent booking (for "Your next booking"), or null. */
export function mostUrgent(list: BookingResponse[], policyFor: (placeId: string) => BookingPolicy, now: number): BookingResponse | null {
  const groups = groupBookings(list)
  const first = urgentOrder(groups, policyFor, now)
  const key = first.now[0] ?? first.later[0]
  return groups.find(g => g.key === key)?.primary ?? null
}

/** "11 min", "1 h 12 min": time left, rounded up so the last minute reads "1 min". */
export function timeLeft(ms: number): string {
  return fmtDuration(Math.max(1, Math.ceil(ms / MINUTE)))
}

export interface LiveLine { tone: StateTone, text: string, urgent: boolean }

/** The one thing to know about a booking now ("Check in now · 11 min left"). */
export function liveLine(b: BookingResponse, policy: BookingPolicy, now: Date): LiveLine {
  const tz = b.seat.timezone
  const t = now.getTime()
  const window = checkInWindow(b, policy)
  switch (phaseOf(b.status, b.endAt, window, t)) {
    case 'upcoming':
      return { tone: 'reserved', text: `Check-in opens ${fmtTime(new Date(window.opensAt), tz)}`, urgent: false }
    case 'checkin':
      return { tone: 'reserved', text: `Check in now · ${timeLeft(window.closesAt - t)} left`, urgent: true }
    case 'late':
      return { tone: 'missed', text: 'Check-in has closed', urgent: false }
    case 'in':
      return { tone: 'active', text: `In your seat · ends ${fmtTime(b.endAt, tz)}`, urgent: false }
    case 'ended':
      return { tone: 'active', text: `Check out now · ended ${fmtTime(b.endAt, tz)}`, urgent: true }
    case 'overdue':
      return { tone: 'overdue', text: 'Check out now', urgent: true }
    default: {
      const meta = BOOKING_STATUS[b.status]
      return { tone: meta.tone, text: meta.member, urgent: false }
    }
  }
}

// ── Words for dates and lengths ──────────────────────────────────────────

const longFormats = new Map<string, Intl.DateTimeFormat>()

/** "Today · Friday 4 December", "Monday 7 December", "Friday 4 December 2025". */
export function longDay(at: string, tz: string, now: Date): string {
  const sameYear = localParts(at, tz).y === localParts(now, tz).y
  const key = `${tz}|${sameYear}`
  let format = longFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }),
    })
    longFormats.set(key, format)
  }
  const text = format.format(new Date(at)).replace(',', '')
  const rel = fmtDay(at, tz, now)
  return ['Today', 'Tomorrow', 'Yesterday'].includes(rel) ? `${rel} · ${text}` : text
}

/** "2 hours", "1 hour 30 min", "45 min". */
export function durationLong(minutes: number): string {
  const m = Math.round(minutes)
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  const hours = `${h} hour${h === 1 ? '' : 's'}`
  return r ? `${hours} ${r} min` : hours
}

/** "18:30" today in the place, "18:30 tomorrow", else "Sat 5 Dec, 18:30". */
export function whenShort(at: number, tz: string, now: Date): string {
  const date = new Date(at)
  const key = localDateKey(date, tz)
  const today = localDateKey(now, tz)
  if (key === today) return fmtTime(date, tz)
  if (key === addDaysToKey(today, 1)) return `${fmtTime(date, tz)} tomorrow`
  return fmtDateTime(date, tz)
}

// ── What the member may do ───────────────────────────────────────────────

export interface ExtendOption { value: string, label: string, add: number }

export interface PassRules {
  extend: boolean
  change: boolean
  cancel: boolean
  extendOptions: ExtendOption[]
  /** One plain sentence under the buttons: what is allowed until when, or why not. */
  note: string | null
}

/** The actions the backend would accept now, and why the others are closed. */
export function passRules(b: BookingResponse, status: BookingStatus, place: PlaceDetailResponse | null, now: Date): PassRules {
  const policy = policyOf(place)
  const tz = b.seat.timezone
  const t = now.getTime()
  const start = Date.parse(b.startAt)
  const end = Date.parse(b.endAt)
  const cutoff = start - policy.modifyCutoffMinutes * MINUTE
  const pending = status === 'PENDING'
  const live = (pending || status === 'CHECKED_IN') && end > t

  const changeable = pending && t <= cutoff && place !== null
  const options = place ? extendOptions(place, b.startAt, b.endAt) : []
  const extendable = live && b.extensionCount < policy.maxExtensions && options.length > 0

  const notes: string[] = []
  if (pending) {
    notes.push(t <= cutoff
      ? `Free to change or cancel until ${whenShort(cutoff, tz, now)}.`
      : `Changes closed at ${fmtTime(new Date(cutoff), tz)}, ${policy.modifyCutoffMinutes} minutes before the start.`)
  }
  else if (status === 'CHECKED_IN' && live) {
    notes.push('You’re checked in, so the time can be extended but not changed or cancelled.')
  }
  if (live && !extendable && place) {
    if (b.extensionCount >= policy.maxExtensions) notes.push(`No extensions left: ${b.extensionCount} of ${policy.maxExtensions} used.`)
    else if ((end - start) / MINUTE + policy.slotMinutes > policy.maxMinutes) notes.push(`Bookings here last at most ${durationLong(policy.maxMinutes)}.`)
    else notes.push(`The place closes at ${fmtTime(b.endAt, tz)}, so there’s no time to add.`)
  }

  return {
    extend: extendable,
    change: changeable,
    cancel: changeable,
    extendOptions: extendable ? options : [],
    note: notes.length ? notes.join(' ') : null,
  }
}

// ── Activity ─────────────────────────────────────────────────────────────

/** One event on a multi-seat booking is recorded per seat; show it once with every label. */
export interface ActivityEntry { id: string, icon: string, at: string, item: ActivityItem, labels: string[] }

export function mergeActivity(items: ActivityItem[]): ActivityEntry[] {
  const merged = new Map<string, ActivityEntry>()
  for (const item of items) {
    const key = `${item.type}|${item.actor}|${item.placeName}|${item.createdAt.slice(0, 19)}`
    const entry = merged.get(key)
    if (entry) {
      if (!entry.labels.includes(item.seatLabel)) entry.labels.push(item.seatLabel)
    }
    else {
      merged.set(key, { id: item.id, icon: EVENT_TYPE[item.type].icon, at: item.createdAt, item, labels: [item.seatLabel] })
    }
  }
  for (const entry of merged.values()) entry.labels.sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  return [...merged.values()]
}
