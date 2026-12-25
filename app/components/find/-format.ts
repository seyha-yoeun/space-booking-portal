/**
 * Words and numbers for the find-a-seat screens, always in the place's
 * timezone. Pure functions, shared by the place list and the place page.
 * (The leading "-" keeps Nuxt from registering this file as a component.)
 */
import type { OpeningHour, PlaceDetailResponse, PlaceType } from '#shared/types/api'
import { DEFAULT_POLICY, WEEKDAYS } from '#shared/domain'
import { addDaysToKey, DAY, fmtTime, localDateKey, openingWindows, weekdayOfKey } from '#shared/utils/time'
import type { StateTone } from '~/utils/vocabulary'

export function policyOf(p: PlaceDetailResponse) {
  return p.bookingPolicy ?? DEFAULT_POLICY
}

/** "2 hours", "1 hour 30 min", "45 min". */
export function durationWords(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  const hours = h ? `${h} hour${h === 1 ? '' : 's'}` : ''
  if (!m) return hours
  return h ? `${hours} ${m} min` : `${m} min`
}

/** Calendar words for a local day key ('2026-12-05'), whatever the viewer's zone. */
export function dayWords(key: string) {
  // Assembled from parts: engines differ on commas ("Fri, 25 Dec" vs "Fri 25 Dec").
  const d = new Date(`${key}T12:00:00Z`)
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(d)
  const day = d.getUTCDate()
  return {
    weekday: f({ weekday: 'short' }),
    day,
    short: `${f({ weekday: 'short' })} ${day} ${f({ month: 'short' })}`,
    long: `${f({ weekday: 'long' })} ${day} ${f({ month: 'long' })}`,
  }
}

/** "today", "tomorrow" or "on Sat 5 Dec", for the day `key` seen from `todayKey`. */
export function relativeDay(key: string, todayKey: string): string {
  if (key === todayKey) return 'today'
  if (key === addDaysToKey(todayKey, 1)) return 'tomorrow'
  return `on ${dayWords(key).short}`
}

export const PLACE_TYPE_PLURAL: Record<PlaceType, string> = {
  LIBRARY: 'Libraries',
  CAFE: 'Cafés',
  COWORKING: 'Coworking',
  OTHER: 'Other',
}

export interface OpenStatus {
  open: boolean
  tone: StateTone
  label: string
  detail: string | null
}

/**
 * Open or closed now, from the opening hours and closures.
 * `list`:   "Open now · until 21:00", "Opens 07:00", "Closed today · opens Mon 07:00"
 * `header`: "Open now · until 21:00", "Closed now · opens 07:00"
 */
export function openStatus(p: PlaceDetailResponse, now: Date, style: 'list' | 'header' = 'list'): OpenStatus {
  const tz = p.timezone
  const t = now.getTime()
  const today = localDateKey(t, tz)
  const windows = openingWindows(p.openingHours, p.closures, tz, addDaysToKey(today, -1), addDaysToKey(today, 8))
  const current = windows.find(w => w.start <= t && t < w.end)
  if (current) {
    return {
      open: true,
      tone: 'active',
      label: 'Open now',
      detail: current.end - t >= DAY ? 'open 24 hours' : `until ${fmtTime(new Date(current.end), tz)}`,
    }
  }
  const next = windows.find(w => w.start > t)
  const nextKey = next ? localDateKey(next.start, tz) : null
  const nextTime = next ? fmtTime(new Date(next.start), tz) : ''
  if (next && nextKey === today) {
    return style === 'list'
      ? { open: false, tone: 'ended', label: `Opens ${nextTime}`, detail: null }
      : { open: false, tone: 'ended', label: 'Closed now', detail: `opens ${nextTime}` }
  }
  const closure = p.closures.find(c => c.date === today)
  const hadHours = !closure && p.openingHours.some(h => h.weekday === weekdayOfKey(today))
  const when = nextKey === addDaysToKey(today, 1) ? 'tomorrow' : nextKey ? dayWords(nextKey).weekday : ''
  return {
    open: false,
    tone: 'ended',
    label: hadHours ? 'Closed now' : 'Closed today',
    detail: next ? `opens ${when} ${nextTime}` : null,
  }
}

export interface HoursRow {
  label: string
  /** null = closed that day */
  open: string | null
  close: string | null
  nextDay: boolean
  allDay: boolean
  today: boolean
}

function sameHours(a: OpeningHour | undefined, b: OpeningHour | undefined) {
  if (!a || !b) return !a && !b
  return a.openTime === b.openTime && a.closeTime === b.closeTime && a.closesNextDay === b.closesNextDay
}

/** The week from Monday, consecutive days with the same hours grouped ("Monday – Friday"). */
export function weekHours(p: PlaceDetailResponse, now: Date): HoursRow[] {
  const todayWd = weekdayOfKey(localDateKey(now, p.timezone))
  const groups: { days: number[], h: OpeningHour | undefined }[] = []
  for (const wd of [1, 2, 3, 4, 5, 6, 0]) {
    const h = p.openingHours.find(x => x.weekday === wd)
    const last = groups[groups.length - 1]
    if (last && sameHours(last.h, h)) last.days.push(wd)
    else groups.push({ days: [wd], h })
  }
  return groups.map(({ days, h }) => {
    const first = WEEKDAYS[days[0]!]!
    const lastDay = WEEKDAYS[days[days.length - 1]!]!
    const open = h ? h.openTime.slice(0, 5) : null
    const close = h ? h.closeTime.slice(0, 5) : null
    return {
      label: days.length === 1 ? first : `${first} – ${lastDay}`,
      open,
      close,
      nextDay: !!h?.closesNextDay,
      allDay: !!h?.closesNextDay && open === close,
      today: days.includes(todayWd),
    }
  })
}

/** Join labels as "W2, W3". */
export function joinLabels(labels: string[]): string {
  return labels.join(', ')
}

/** "W4" / "W3 and W4" / "W2, W3 and W4". */
export function listLabels(labels: string[]): string {
  if (labels.length <= 1) return labels[0] ?? ''
  return `${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}`
}

/**
 * Where a place goes in the list at `now`: open now first, then by its next
 * opening (soonest first), then places with no opening in the next week or
 * no known hours; ties by name.
 */
export function placeOrderKey(p: PlaceDetailResponse | null | undefined, now: number): { group: number, at: number } {
  if (!p) return { group: 2, at: 0 }
  const today = localDateKey(now, p.timezone)
  const windows = openingWindows(p.openingHours, p.closures, p.timezone, addDaysToKey(today, -1), addDaysToKey(today, 8))
  if (windows.some(w => w.start <= now && now < w.end)) return { group: 0, at: 0 }
  const next = windows.find(w => w.start > now)
  return next ? { group: 1, at: next.start } : { group: 2, at: 0 }
}
