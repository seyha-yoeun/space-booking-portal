/**
 * Seat tooltip detail lines ("Free 14:00–18:30 today", "Booked 13:00–16:00"),
 * from GET /seats/:id/availability for the opening hours of the chosen day.
 * Fetched lazily the first time a seat is hovered or focused, and cached per
 * seat and day; until then the line says what the plan already knows.
 *
 * Each seat reads its own line (`describe`) from a shallow-reactive cache, so
 * an answer for one seat re-renders that seat only; the page provides the
 * store (SEAT_DETAILS) and <FindPlanSeat> injects it.
 * (The leading "-" keeps Nuxt from registering this file as a component.)
 */
import type { InjectionKey, Ref } from 'vue'
import type { PlaceDetailResponse, SeatAvailabilityResponse } from '#shared/types/api'
import { addDaysToKey, ceilToSlot, fmtTime, localDateKey, openingWindows, zonedToUtc } from '#shared/utils/time'
import { api } from '~/api'
import { policyOf, relativeDay } from './-format'
import type { PlanSeatState } from './-plan'

interface Window { startAt: string, endAt: string }

export type SeatDetails = ReturnType<typeof useSeatDetails>
export const SEAT_DETAILS: InjectionKey<SeatDetails> = Symbol('seat-details')

export function useSeatDetails(opts: {
  place: Ref<PlaceDetailResponse | null>
  date: Ref<string | null>
  startAt: Ref<string | null>
  endAt: Ref<string | null>
  now: Ref<Date>
}) {
  const cache = shallowReactive(new Map<string, SeatAvailabilityResponse | null>())
  const inflight = new Set<string>()

  /** The chosen day's opening hours around the chosen time, kept within that local day. */
  const window = computed<Window | null>(() => {
    const p = opts.place.value
    const key = opts.date.value
    const s = opts.startAt.value
    const e = opts.endAt.value
    if (!p || !key || !s || !e) return null
    const sMs = new Date(s).getTime()
    const eMs = new Date(e).getTime()
    const w = openingWindows(p.openingHours, p.closures, p.timezone, addDaysToKey(key, -1), addDaysToKey(key, 1))
      .find(x => x.start <= sMs && x.end >= eMs)
    if (!w) return null
    const dayStart = zonedToUtc(key, '00:00', p.timezone).getTime()
    const dayEnd = zonedToUtc(addDaysToKey(key, 1), '00:00', p.timezone).getTime()
    const from = Math.max(w.start, Math.min(dayStart, sMs))
    const to = Math.min(w.end, Math.max(dayEnd, eMs))
    return { startAt: new Date(from).toISOString(), endAt: new Date(to).toISOString() }
  })

  const keyOf = (seatId: string, w: Window) => `${seatId}|${w.startAt}|${w.endAt}`

  function inspect(seatId: string) {
    const w = window.value
    if (!w) return
    const key = keyOf(seatId, w)
    if (cache.has(key) || inflight.has(key)) return
    inflight.add(key)
    api.seats.availability(seatId, w.startAt, w.endAt).then(
      (a) => { cache.set(key, a) },
      () => { cache.set(key, null) },
    ).finally(() => inflight.delete(key))
  }

  /** The tooltip line for one seat; reactive on that seat's cache entry only. */
  function describe(seatId: string, state: PlanSeatState): string {
    if (state === 'off') return 'Out of service'
    const w = window.value
    const a = w ? cache.get(keyOf(seatId, w)) : null
    const p = opts.place.value
    const s = opts.startAt.value
    const e = opts.endAt.value
    if (!p || !s || !e || !w || !a) return state === 'free' ? 'Free for your time' : 'Booked at this time'
    const tz = p.timezone
    const sMs = new Date(s).getTime()
    const eMs = new Date(e).getTime()
    const busy = a.busy.map(b => ({ s: new Date(b.startAt).getTime(), e: new Date(b.endAt).getTime() }))
    const overlapping = busy.filter(b => b.s < eMs && b.e > sMs)
    if (state === 'booked') {
      if (!overlapping.length) return a.occupiedNow ? 'Someone is in this seat now' : 'Booked at this time'
      const from = Math.min(...overlapping.map(b => b.s))
      const to = Math.max(...overlapping.map(b => b.e))
      return `Booked ${fmtTime(new Date(from), tz)}–${fmtTime(new Date(to), tz)}`
    }
    const earliest = ceilToSlot(opts.now.value, policyOf(p).slotMinutes, tz).getTime()
    const from = Math.max(new Date(w.startAt).getTime(), earliest, ...busy.filter(b => b.e <= sMs).map(b => b.e))
    const to = Math.min(new Date(w.endAt).getTime(), ...busy.filter(b => b.s >= eMs).map(b => b.s))
    if (from > sMs || to < eMs) return 'Free for your time'
    const day = relativeDay(localDateKey(sMs, tz), localDateKey(opts.now.value, tz))
    return `Free ${fmtTime(new Date(from), tz)}–${fmtTime(new Date(to), tz)} ${day}`
  }

  /** Forget cached days, e.g. after a booking conflict showed the plan was stale. */
  function reset() {
    cache.clear()
  }

  return { describe, inspect, reset }
}
