/**
 * The seat plan as the member sees it: areas in floor order, seats in natural
 * label order, each seat free / booked / out of service for the chosen window.
 * (The leading "-" keeps Nuxt from registering this file as a component.)
 */
import type { AreaResponse, SeatResponse } from '#shared/types/api'
import { seatFeatures, type SeatFeature } from '~/utils/vocabulary'

export type PlanSeatState = 'free' | 'booked' | 'off'

export interface PlanSeat {
  id: string
  label: string
  state: PlanSeatState
  features: SeatFeature[]
  /** Tooltip first line: "W4 · Window, power outlet". */
  hint: string
}

export interface PlanArea {
  key: string
  name: string
  /** "Floor 2 · Single desks facing the river" */
  note: string | null
  seats: PlanSeat[]
  free: number
  /** Seat columns on desktop: 6 at most, two even rows for mid-sized areas. */
  columns: number
}

export const naturalCompare = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' })

function sentenceList(parts: string[]): string {
  return parts.map((p, i) => (i === 0 ? p : p.charAt(0).toLowerCase() + p.slice(1))).join(', ')
}

export function seatHint(label: string, features: SeatFeature[]): string {
  return features.length ? `${label} · ${sentenceList(features.map(f => f.label.replace(/^By a window$/, 'Window')))}` : label
}

export function planColumns(n: number): number {
  if (n <= 6) return Math.max(n, 1)
  return Math.min(6, Math.ceil(n / 2))
}

function areaNote(a: AreaResponse): string | null {
  const parts = [a.floor ? `Floor ${a.floor}` : null, a.description?.trim().replace(/\.$/, '') || null].filter(Boolean)
  return parts.length ? parts.join(' · ') : null
}

function toPlanSeat(s: SeatResponse, available: ReadonlySet<string>): PlanSeat {
  const features = seatFeatures(s.features)
  return {
    id: s.id,
    label: s.label,
    state: s.status !== 'ACTIVE' ? 'off' : available.has(s.id) ? 'free' : 'booked',
    features,
    hint: seatHint(s.label, features),
  }
}

function group(key: string, name: string, note: string | null, seats: PlanSeat[]): PlanArea {
  return { key, name, note, seats, free: seats.filter(s => s.state === 'free').length, columns: planColumns(seats.length) }
}

export function buildPlan(areas: AreaResponse[], seats: SeatResponse[], available: ReadonlySet<string>): PlanArea[] {
  const sorted = [...seats].sort((a, b) => naturalCompare(a.label, b.label))
  const known = new Set(areas.map(a => a.id))
  const orderedAreas = [...areas].sort((a, b) => {
    if (a.floor !== b.floor) {
      if (a.floor === null) return 1
      if (b.floor === null) return -1
      return naturalCompare(a.floor, b.floor)
    }
    return naturalCompare(a.name, b.name)
  })
  const out: PlanArea[] = []
  for (const a of orderedAreas) {
    const own = sorted.filter(s => s.areaId === a.id).map(s => toPlanSeat(s, available))
    if (own.length) out.push(group(a.id, a.name, areaNote(a), own))
  }
  const rest = sorted.filter(s => !s.areaId || !known.has(s.areaId)).map(s => toPlanSeat(s, available))
  if (rest.length) out.push(group('other', 'Other seats', null, rest))
  return out
}

/** Feature toggles: features that some, but not all, seats in service have. */
export function featureFilters(areas: PlanArea[]): SeatFeature[] {
  const inService = areas.flatMap(a => a.seats).filter(s => s.state !== 'off')
  const counts = new Map<string, { feature: SeatFeature, n: number }>()
  for (const s of inService) {
    for (const f of s.features) {
      const entry = counts.get(f.short)
      if (entry) entry.n++
      else counts.set(f.short, { feature: f, n: 1 })
    }
  }
  return [...counts.values()].filter(c => c.n < inService.length).map(c => c.feature)
}

export function matchesFilters(seat: PlanSeat, filters: readonly string[]): boolean {
  return filters.every(f => seat.features.some(x => x.short === f))
}
