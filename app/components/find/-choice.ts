/**
 * The time choice on the place page (day, start, length), derived from the
 * place's hours, closures and policy with the shared slot helpers, so only
 * times the API accepts are offered. The URL carries `?date&start&for`;
 * `resolveChoice` turns whatever is there into a valid choice.
 * (The leading "-" keeps Nuxt from registering this file as a component.)
 */
import type { PlaceDetailResponse } from '#shared/types/api'
import { dayOptions, durationOptions, startOptions, type DayOption } from '#shared/utils/slots'
import { fmtDuration, fmtTime, MINUTE } from '#shared/utils/time'
import { durationWords } from './-format'

export interface StartChoice { value: string, label: string, iso: string }
export interface DurationChoice { value: number, label: string, short: string, until: string, description: string }
export interface TimeSummary { dateLong: string, free: number | null, total: number, closed: boolean }

export function startChoices(p: PlaceDetailResponse, key: string, now: number): StartChoice[] {
  const seen = new Set<string>()
  return startOptions(p, key, now)
    .filter(o => !seen.has(o.label) && seen.add(o.label))
    .map(o => ({ value: o.label, label: o.label, iso: o.value }))
}

export function durationChoices(p: PlaceDetailResponse, startIso: string): DurationChoice[] {
  const s = new Date(startIso).getTime()
  return durationOptions(p, startIso).map((o) => {
    const until = fmtTime(new Date(s + o.value * MINUTE), p.timezone)
    return { value: o.value, label: durationWords(o.value), short: fmtDuration(o.value), until, description: `until ${until}` }
  })
}

const DEFAULT_MINUTES = 120

function pickDuration(choices: DurationChoice[], wanted: number | null): number | undefined {
  if (wanted !== null && choices.some(c => c.value === wanted)) return wanted
  const upToDefault = choices.filter(c => c.value <= DEFAULT_MINUTES)
  return (upToDefault[upToDefault.length - 1] ?? choices[0])?.value
}

export interface ResolvedChoice {
  days: DayOption[]
  date: string
  /** The chosen day is closed (or nothing is bookable at all). */
  closed: boolean
  starts: StartChoice[]
  start: StartChoice | undefined
  durations: DurationChoice[]
  duration: number | undefined
  /** UTC ISO window of the choice, when complete. */
  startAt: string | null
  endAt: string | null
}

export function resolveChoice(
  p: PlaceDetailResponse,
  want: { date: string | null, start: string | null, minutes: number | null },
  now: number,
): ResolvedChoice {
  const days = dayOptions(p, now)
  const requested = days.find(d => d.key === want.date)
  const day = requested ?? days.find(d => d.open) ?? days[0]!
  const empty = { starts: [], start: undefined, durations: [], duration: undefined, startAt: null, endAt: null }
  if (!day.open) return { days, date: day.key, closed: true, ...empty }
  const starts = startChoices(p, day.key, now)
  const start = starts.find(s => s.value === want.start) ?? starts[0]
  if (!start) return { days, date: day.key, closed: true, ...empty }
  const durations = durationChoices(p, start.iso)
  const duration = pickDuration(durations, want.minutes)
  const startAt = start.iso
  const endAt = duration === undefined ? null : new Date(new Date(startAt).getTime() + duration * MINUTE).toISOString()
  return { days, date: day.key, closed: false, starts, start, durations, duration, startAt, endAt }
}
