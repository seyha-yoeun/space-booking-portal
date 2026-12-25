/**
 * Alerts vocabulary and state shared by the alerts page and the bell menu:
 * filters, when an alert happened, day groups, the "seen" mark kept in
 * localStorage, and booking context ("S3 · Orussey Night Desk · 23:15–01:45")
 * cached per booking id.
 *
 * Notifications carry no place, so their own times are shown in the viewer's
 * timezone; a booking's times stay in its place's timezone.
 */
import type { MaybeRefOrGetter } from 'vue'
import type { BookingEventType, NotificationResponse, NotificationType } from '#shared/types/api'
import { api } from '~/api'

export const VIEWER_TZ = Intl.DateTimeFormat().resolvedOptions().timeZone

// ── Filters ──────────────────────────────────────────────────────────────

export type AlertFilter = 'all' | 'attendance' | 'changes' | 'problems'

const ATTENDANCE: NotificationType[] = ['CHECKED_IN', 'CHECKED_OUT', 'CHECKOUT_REMINDER']
const CHANGES: NotificationType[] = ['BOOKING_CONFIRMED', 'BOOKING_MODIFIED', 'BOOKING_EXTENDED', 'BOOKING_CANCELLED']
const PROBLEMS: NotificationType[] = ['LATE_CHECKIN', 'BOOKING_EXPIRED', 'FORGOTTEN_CHECKOUT']

export const ALERT_FILTERS: { value: AlertFilter, label: string, empty: string }[] = [
  { value: 'all', label: 'All', empty: 'No alerts yet' },
  { value: 'attendance', label: 'Check-in & checkout', empty: 'No check-in or checkout alerts' },
  { value: 'changes', label: 'Changes', empty: 'No booking changes' },
  { value: 'problems', label: 'Problems', empty: 'No problems' },
]

export function parseFilter(value: unknown): AlertFilter {
  return ALERT_FILTERS.some(f => f.value === value) ? value as AlertFilter : 'all'
}

export function matchesFilter(n: NotificationResponse, filter: AlertFilter): boolean {
  switch (filter) {
    case 'attendance': return ATTENDANCE.includes(n.type)
    case 'changes': return CHANGES.includes(n.type)
    case 'problems': return PROBLEMS.includes(n.type) || n.status === 'FAILED'
    default: return true
  }
}

// ── Tones ────────────────────────────────────────────────────────────────

/** Icon circle per tone: a light tint of the state colour, the AA-safe text colour for the icon. Codes stay neutral. */
export const TINT: Record<StateTone | 'neutral', string> = {
  reserved: 'bg-state-reserved/10 text-info dark:bg-state-reserved/15',
  active: 'bg-state-active/10 text-success dark:bg-state-active/15',
  overdue: 'bg-state-overdue/10 text-error dark:bg-state-overdue/15',
  missed: 'bg-state-missed/12 text-warning dark:bg-state-missed/15',
  ended: 'bg-elevated text-toned',
  neutral: 'bg-elevated text-toned',
}

/** Activity events take the tone of the booking state they lead to. */
export const EVENT_TONE: Record<BookingEventType, StateTone | 'neutral'> = {
  CREATED: 'reserved',
  MODIFIED: 'reserved',
  EXTENDED: 'reserved',
  CHECKED_IN: 'active',
  CHECKED_OUT: 'ended',
  CANCELLED: 'ended',
  EXPIRED: 'missed',
  OVERDUE: 'overdue',
  OVERDUE_RESOLVED: 'neutral',
}

// ── Time ─────────────────────────────────────────────────────────────────

/** When the alert went out, or is due to. */
export function alertAt(n: NotificationResponse): string {
  return n.sentAt ?? n.scheduledAt
}

/** Still waiting to go out, in the future. */
export function isUpcoming(n: NotificationResponse, now: Date): boolean {
  return n.status === 'PENDING' && new Date(n.scheduledAt).getTime() > now.getTime()
}

/** Has reached the member (or was handled) after `seenAt`. */
export function isUnread(n: NotificationResponse, seenAt: number, now: Date): boolean {
  if (n.status === 'PENDING') return false
  const at = new Date(alertAt(n)).getTime()
  return at > seenAt && at <= now.getTime()
}

/** "Today", "Yesterday", "Mon 21 Dec" (with the year when it isn't this year). */
export function dayLabel(at: string, now: Date): string {
  const label = fmtDay(at, VIEWER_TZ, now)
  if (label !== fmtDate(at, VIEWER_TZ)) return label
  return localParts(at, VIEWER_TZ).y === localParts(now, VIEWER_TZ).y ? label : fmtDate(at, VIEWER_TZ, 'long')
}

/** Right-hand stamp: "12 min ago" within the hour, otherwise "14:05" (the day is in the heading). */
export function rowStamp(at: string, now: Date): string {
  const ago = now.getTime() - new Date(at).getTime()
  if (ago >= 0 && ago < HOUR) return fmtRelative(at, now)
  return fmtTime(at, VIEWER_TZ)
}

/** After "Due ": "23:00" today, "Tomorrow 09:05", "Tue 09:05" this week, "Mon 4 Jan 09:05" later. */
export function dueStamp(at: string, now: Date): string {
  const day = fmtDay(at, VIEWER_TZ, now)
  const time = fmtTime(at, VIEWER_TZ)
  if (day === 'Today') return time
  if (day === 'Tomorrow') return `Tomorrow ${time}`
  const date = fmtDate(at, VIEWER_TZ)
  return new Date(at).getTime() - now.getTime() < 6 * DAY ? `${date.split(' ')[0]} ${time}` : `${date} ${time}`
}

export interface DayGroup<T> { key: string, label: string, items: T[] }

/** Newest first, one group per viewer-local day. */
export function groupByDay<T>(items: T[], at: (item: T) => string, now: Date): DayGroup<T>[] {
  const sorted = [...items].sort((a, b) => at(b).localeCompare(at(a)))
  const groups: DayGroup<T>[] = []
  for (const item of sorted) {
    const key = localDateKey(at(item), VIEWER_TZ)
    const last = groups[groups.length - 1]
    if (last?.key === key) last.items.push(item)
    else groups.push({ key, label: dayLabel(at(item), now), items: [item] })
  }
  return groups
}

/** Reminders still to come (soonest first) under "Coming up", then everything else by day. */
export function groupAlerts(items: NotificationResponse[], now: Date): DayGroup<NotificationResponse>[] {
  const upcoming = items.filter(n => isUpcoming(n, now)).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
  const rest = groupByDay(items.filter(n => !isUpcoming(n, now)), alertAt, now)
  return upcoming.length ? [{ key: 'upcoming', label: 'Coming up', items: upcoming }, ...rest] : rest
}

// ── Seen mark ────────────────────────────────────────────────────────────

const seenVersion = ref(0)
let listening = false

function readSeen(userId: string): number {
  try {
    return Number(localStorage.getItem(`sb-alerts-seen:${userId}`)) || 0
  }
  catch {
    return Date.now()
  }
}

/**
 * When the member last opened the bell menu or the alerts page, per user
 * (`localStorage['sb-alerts-seen:<userId>']`; the backend keeps no read state).
 * Follows other tabs through the `storage` event.
 */
export function useAlertsSeen() {
  const session = useSession()
  if (import.meta.client && !listening) {
    listening = true
    window.addEventListener('storage', (e) => {
      if (e.key?.startsWith('sb-alerts-seen:')) seenVersion.value++
    })
  }
  const seenAt = computed(() => {
    void seenVersion.value
    const id = session.user.value?.id
    return id ? readSeen(id) : Date.now()
  })
  function markSeen() {
    const id = session.user.value?.id
    if (!id) return
    try {
      localStorage.setItem(`sb-alerts-seen:${id}`, String(Date.now()))
    }
    catch {
      return
    }
    seenVersion.value++
  }
  return { seenAt, markSeen }
}

// ── Booking context ──────────────────────────────────────────────────────

export interface BookingContext { seat: string, place: string, startAt: string, endAt: string, timezone: string }

/** null: couldn't be read; the row is shown without context. */
const contexts = shallowReactive(new Map<string, BookingContext | null>())
const inflight = new Set<string>()

function loadContext(id: string) {
  if (contexts.has(id) || inflight.has(id)) return
  inflight.add(id)
  api.bookings.get(id)
    .then(b => contexts.set(id, { seat: b.seat.label, place: b.seat.placeName, startAt: b.startAt, endAt: b.endAt, timezone: b.seat.timezone }))
    .catch(() => contexts.set(id, null))
    .finally(() => inflight.delete(id))
}

/** The booking an alert or event is about, fetched once per id for the session. undefined while loading. */
export function useBookingContext(bookingId: MaybeRefOrGetter<string | null>) {
  watchEffect(() => {
    const id = toValue(bookingId)
    if (id) loadContext(id)
  })
  return computed<BookingContext | null | undefined>(() => {
    const id = toValue(bookingId)
    if (!id) return null
    return contexts.has(id) ? contexts.get(id) : undefined
  })
}
