/**
 * Options for picking a booking time, derived from the place's opening hours,
 * closures and booking policy, in the place's timezone. Only offers times the
 * API would accept (aligned, within hours, within max_advance_days).
 */
import type { PlaceDetailResponse } from '../types/api'
import { DEFAULT_POLICY } from '../domain'
import { addDaysToKey, ceilToSlot, DAY, fmtDuration, fmtTime, localDateKey, MINUTE, openingWindows, weekdayOfKey } from './time'

export interface DayOption { key: string; top: string; bottom: string; open: boolean; reason?: string }

const policyOf = (p: PlaceDetailResponse) => p.bookingPolicy ?? DEFAULT_POLICY

function windowsAround(p: PlaceDetailResponse, key: string) {
  return openingWindows(p.openingHours, p.closures, p.timezone, addDaysToKey(key, -1), addDaysToKey(key, 1))
}

export function dayOptions(p: PlaceDetailResponse, now = Date.now()): DayOption[] {
  const pol = policyOf(p)
  const today = localDateKey(now, p.timezone)
  const days: DayOption[] = []
  for (let i = 0; i <= Math.min(pol.maxAdvanceDays, 13); i++) {
    const key = addDaysToKey(today, i)
    const closure = p.closures.find(c => c.date === key)
    const starts = startOptions(p, key, now)
    const dt = new Date(`${key}T12:00:00Z`)
    days.push({
      key,
      top: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dt.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
      bottom: dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      open: starts.length > 0,
      reason: closure ? (closure.reason ?? 'Closed') : !p.openingHours.some(h => h.weekday === weekdayOfKey(key)) ? 'Closed' : starts.length ? undefined : 'Full day passed',
    })
  }
  return days
}

/** Slot-aligned start times on local day `key` that leave room for the shortest booking. */
export function startOptions(p: PlaceDetailResponse, key: string, now = Date.now()) {
  const pol = policyOf(p)
  const tz = p.timezone
  const latest = now + pol.maxAdvanceDays * DAY
  const out: { value: string; label: string }[] = []
  for (const w of windowsAround(p, key)) {
    let t = Math.max(w.start, ceilToSlot(new Date(now), pol.slotMinutes, tz).getTime())
    t = ceilToSlot(new Date(t), pol.slotMinutes, tz).getTime()
    for (; t + pol.minMinutes * MINUTE <= w.end && t <= latest; t += pol.slotMinutes * MINUTE) {
      if (localDateKey(t, tz) !== key) continue
      out.push({ value: new Date(t).toISOString(), label: fmtTime(new Date(t), tz) })
    }
  }
  return out
}

/** Lengths from min to max in slot steps that end before closing. */
export function durationOptions(p: PlaceDetailResponse, startIso: string) {
  const pol = policyOf(p)
  const s = new Date(startIso).getTime()
  const w = windowsAround(p, localDateKey(s, p.timezone)).find(x => x.start <= s && x.end > s)
  if (!w) return []
  const out: { value: number; label: string }[] = []
  for (let m = pol.minMinutes; m <= pol.maxMinutes; m += pol.slotMinutes) {
    if (s + m * MINUTE > w.end) break
    if (pol.slotMinutes < 30 && m > 120 && m % 30 !== 0) continue
    out.push({ value: m, label: `${fmtDuration(m)} · until ${fmtTime(new Date(s + m * MINUTE), p.timezone)}` })
  }
  return out
}

/** Ends an extension may move to: later, aligned, within max length and opening hours. */
export function extendOptions(p: PlaceDetailResponse, startIso: string, endIso: string) {
  const pol = policyOf(p)
  const s = new Date(startIso).getTime()
  const e = new Date(endIso).getTime()
  const w = windowsAround(p, localDateKey(s, p.timezone)).find(x => x.start <= s && x.end >= e)
  const out: { value: string; label: string; add: number }[] = []
  for (let add = pol.slotMinutes; e + add * MINUTE - s <= pol.maxMinutes * MINUTE; add += pol.slotMinutes) {
    const end = e + add * MINUTE
    if (w && end > w.end) break
    if (add > 60 && add % 30 !== 0) continue
    out.push({ value: new Date(end).toISOString(), label: fmtTime(new Date(end), p.timezone), add })
    if (out.length >= 8) break
  }
  return out
}
