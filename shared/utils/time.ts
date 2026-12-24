/**
 * Time helpers. Storage is UTC ISO; everything shown or validated uses the
 * place's IANA timezone (AGENTS.md §6.6), the same way the backend does.
 */
import type { Closure, OpeningHour } from '../types/api'

export const MINUTE = 60_000
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

const partsCache = new Map<string, Intl.DateTimeFormat>()
function partsFmt(tz: string) {
  let f = partsCache.get(tz)
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short',
    })
    partsCache.set(tz, f)
  }
  return f
}

const WD: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

export interface LocalParts { y: number, m: number, d: number, hh: number, mm: number, ss: number, weekday: number }

export function localParts(at: Date | string | number, tz: string): LocalParts {
  const p: Record<string, string> = {}
  for (const x of partsFmt(tz).formatToParts(new Date(at))) p[x.type] = x.value
  return { y: +p.year!, m: +p.month!, d: +p.day!, hh: +p.hour!, mm: +p.minute!, ss: +p.second!, weekday: WD[p.weekday!] ?? 0 }
}

/** Minutes the zone is ahead of UTC at that instant. */
export function zoneOffsetMinutes(at: Date | string | number, tz: string): number {
  const date = new Date(at)
  const p = localParts(date, tz)
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss)
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / MINUTE)
}

/** Local wall-clock date ('YYYY-MM-DD') + time ('HH:mm[:ss]') in tz → UTC Date. */
export function zonedToUtc(date: string, time: string, tz: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  const [hh, mm] = time.split(':').map(Number) as [number, number]
  const guess = Date.UTC(y, m - 1, d, hh, mm)
  const off1 = zoneOffsetMinutes(guess, tz)
  const t = guess - off1 * MINUTE
  const off2 = zoneOffsetMinutes(t, tz)
  return new Date(off1 === off2 ? t : guess - off2 * MINUTE)
}

const pad = (n: number) => String(n).padStart(2, '0')

export function localDateKey(at: Date | string | number, tz: string): string {
  const p = localParts(at, tz)
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`
}

export function addDaysToKey(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`
}

export function weekdayOfKey(key: string): number {
  const [y, m, d] = key.split('-').map(Number) as [number, number, number]
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** "2026-11-09 10:00", the backend's localStartAt format. */
export function formatLocal(at: Date | string, tz: string): string {
  const p = localParts(at, tz)
  return `${p.y}-${pad(p.m)}-${pad(p.d)} ${pad(p.hh)}:${pad(p.mm)}`
}

export function fmtTime(at: Date | string, tz: string): string {
  const p = localParts(at, tz)
  return `${pad(p.hh)}:${pad(p.mm)}`
}

export function fmtDate(at: Date | string, tz: string, style: 'short' | 'long' = 'short'): string {
  // Built from parts: engines differ on punctuation ("Fri, 25 Dec" vs "Fri 25 Dec"); the design uses no comma.
  const parts: Record<string, string> = {}
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(style === 'long' ? { year: 'numeric' } : {}),
  })
  for (const p of fmt.formatToParts(new Date(at))) parts[p.type] = p.value
  return [parts.weekday, parts.day, parts.month, parts.year].filter(Boolean).join(' ')
}

/** "Today", "Tomorrow", "Yesterday" or "Thu 4 Dec" relative to now in tz. */
export function fmtDay(at: Date | string, tz: string, now = new Date()): string {
  const key = localDateKey(at, tz)
  const today = localDateKey(now, tz)
  if (key === today) return 'Today'
  if (key === addDaysToKey(today, 1)) return 'Tomorrow'
  if (key === addDaysToKey(today, -1)) return 'Yesterday'
  return fmtDate(at, tz)
}

export function fmtRange(start: string, end: string, tz: string): string {
  return `${fmtTime(start, tz)}–${fmtTime(end, tz)}`
}

export function fmtDateTime(at: Date | string, tz: string): string {
  return `${fmtDate(at, tz)}, ${fmtTime(at, tz)}`
}

export function minutesBetween(a: Date | string, b: Date | string): number {
  return (new Date(b).getTime() - new Date(a).getTime()) / MINUTE
}

export function fmtDuration(minutes: number): string {
  const m = Math.round(Math.abs(minutes))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${r} min` : `${h} h`
}

/** "in 25 min", "3 h ago", "2 days ago". */
export function fmtRelative(at: Date | string, now = new Date()): string {
  const diff = minutesBetween(now, at)
  const abs = Math.abs(diff)
  let text: string
  if (abs < 1) return 'just now'
  if (abs < 60) text = `${Math.round(abs)} min`
  else if (abs < 60 * 24) text = `${Math.round(abs / 60)} h`
  else if (abs < 60 * 24 * 30) {
    const d = Math.round(abs / (60 * 24))
    text = `${d} day${d === 1 ? '' : 's'}`
  }
  else {
    const mo = Math.round(abs / (60 * 24 * 30))
    text = `${mo} month${mo === 1 ? '' : 's'}`
  }
  return diff > 0 ? `in ${text}` : `${text} ago`
}

/** Viewer-local date and time, for account metadata that has no place. */
export function fmtStamp(at: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(at))
}

export function fmtDay2(at: Date | string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(at))
}

/** Start and end on the place's local slot grid (booking-rules.service.ts). */
export function isAligned(at: Date | string, slotMinutes: number, tz: string): boolean {
  const date = new Date(at)
  const local = date.getTime() + zoneOffsetMinutes(date, tz) * MINUTE
  const slot = slotMinutes * MINUTE
  return ((local % slot) + slot) % slot === 0
}

/** Next instant ≥ `at` on the slot grid. */
export function ceilToSlot(at: Date, slotMinutes: number, tz: string): Date {
  const off = zoneOffsetMinutes(at, tz) * MINUTE
  const slot = slotMinutes * MINUTE
  const local = at.getTime() + off
  return new Date(Math.ceil(local / slot) * slot - off)
}

export function floorToSlot(at: Date, slotMinutes: number, tz: string): Date {
  const off = zoneOffsetMinutes(at, tz) * MINUTE
  const slot = slotMinutes * MINUTE
  return new Date(Math.floor((at.getTime() + off) / slot) * slot - off)
}

/** Opening windows (UTC) whose local open date falls in [fromKey, toKey]. */
export function openingWindows(hours: OpeningHour[], closures: Closure[], tz: string, fromKey: string, toKey: string) {
  const closed = new Set(closures.map(c => c.date))
  const windows: { start: number, end: number, dateKey: string }[] = []
  for (let key = fromKey; key <= toKey; key = addDaysToKey(key, 1)) {
    if (closed.has(key)) continue
    const h = hours.find(x => x.weekday === weekdayOfKey(key))
    if (!h) continue
    const start = zonedToUtc(key, h.openTime, tz).getTime()
    const end = h.closesNextDay
      ? zonedToUtc(addDaysToKey(key, 1), h.closeTime, tz).getTime()
      : zonedToUtc(key, h.closeTime, tz).getTime()
    windows.push({ start, end: end <= start ? start + DAY : end, dateKey: key })
  }
  windows.sort((a, b) => a.start - b.start)
  // Merge touching windows so a 24/7 place reads as one long window.
  const merged: typeof windows = []
  for (const w of windows) {
    const last = merged[merged.length - 1]
    if (last && w.start <= last.end) last.end = Math.max(last.end, w.end)
    else merged.push({ ...w })
  }
  return merged
}

/** Place open for the whole range: hours and closures in the place's timezone. */
export function isOpenFor(hours: OpeningHour[], closures: Closure[], tz: string, start: Date | string, end: Date | string): boolean {
  const s = new Date(start).getTime()
  const e = new Date(end).getTime()
  const from = addDaysToKey(localDateKey(s, tz), -1)
  const to = localDateKey(e, tz)
  return openingWindows(hours, closures, tz, from, to).some(w => w.start <= s && w.end >= e)
}

/** Today's hours as text: "07:00–22:00", "Open 24 hours", "Closed". */
export function hoursText(h: OpeningHour | undefined): string {
  if (!h) return 'Closed'
  const o = h.openTime.slice(0, 5)
  const c = h.closeTime.slice(0, 5)
  if (h.closesNextDay && o === c) return 'Open 24 hours'
  return `${o}–${c}${h.closesNextDay ? ' (next day)' : ''}`
}
