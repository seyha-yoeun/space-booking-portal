<script lang="ts">
import type { AreaResponse, SeatResponse } from '#shared/types/api'

/** Seats of a place grouped the way the floor reads: listed areas, areas the API no longer lists, no area. */
export interface SeatGroup {
  key: string
  kind: 'area' | 'hidden' | 'none'
  /** The area id seats in this group point to (null: no area). */
  areaId: string | null
  area: AreaResponse | null
  title: string
  note: string
  seats: SeatResponse[]
  /** Seats out of service (MAINTENANCE or UNAVAILABLE). */
  off: number
}

const naturalKey = (label: string) => label.replace(/\d+/g, d => d.padStart(6, '0')).toLowerCase()
export const bySeatLabel = (a: SeatResponse, b: SeatResponse) => naturalKey(a.label).localeCompare(naturalKey(b.label))

export function areaNote(area: AreaResponse): string {
  return [area.isActive ? null : 'Inactive', area.floor ? `Floor ${area.floor}` : null, area.description].filter(Boolean).join(' · ')
}

export function groupSeats(areas: AreaResponse[], seats: SeatResponse[]): SeatGroup[] {
  const sorted = [...seats].sort(bySeatLabel)
  const known = new Set(areas.map(a => a.id))
  const make = (g: Omit<SeatGroup, 'off'>): SeatGroup => ({ ...g, off: g.seats.filter(s => s.status !== 'ACTIVE').length })
  const groups = areas.map(area => make({
    key: area.id,
    kind: 'area',
    areaId: area.id,
    area,
    title: area.name,
    note: areaNote(area),
    seats: sorted.filter(s => s.areaId === area.id),
  }))
  const hiddenIds = [...new Set(sorted.filter(s => s.areaId && !known.has(s.areaId)).map(s => s.areaId as string))]
  for (const id of hiddenIds) {
    groups.push(make({
      key: id,
      kind: 'hidden',
      areaId: id,
      area: null,
      title: 'Inactive area',
      note: 'The API doesn’t list inactive areas, so its name isn’t known here.',
      seats: sorted.filter(s => s.areaId === id),
    }))
  }
  const loose = sorted.filter(s => !s.areaId)
  if (loose.length || !areas.length) {
    groups.push(make({ key: 'none', kind: 'none', areaId: null, area: null, title: 'No area', note: 'Seats not assigned to an area', seats: loose }))
  }
  return groups
}

export function seatCountText(g: Pick<SeatGroup, 'seats' | 'off'>): string {
  const n = g.seats.length
  return `${n} ${n === 1 ? 'seat' : 'seats'}${g.off ? ` · ${g.off} out of service` : ''}`
}
</script>

<script setup lang="ts">
/**
 * The floor as members see it, drawn for staff: each area is an outlined room
 * with its seats as xs tiles and its counts. Any seat can be selected; the
 * dashed tile at the end of a room adds a seat there.
 */
defineProps<{
  groups: SeatGroup[]
  selectedId: string | null
  /** Writes are refused (e.g. a busy area activation). */
  busyAreaId?: string | null
}>()

defineEmits<{
  select: [seatId: string]
  add: [areaId: string | null]
  activateArea: [areaId: string]
}>()
</script>

<template>
  <div class="@container overflow-hidden rounded-lg border border-accented">
    <div class="-m-px grid @2xl:grid-cols-2 @6xl:grid-cols-3">
      <section
        v-for="g in groups"
        :key="g.key"
        class="relative min-w-0 border-t border-l border-default px-5 pt-4 pb-5"
        :aria-label="g.title"
      >
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <h3
              class="truncate text-sm font-semibold tracking-[-0.01em]"
              :class="g.kind === 'area' ? 'text-highlighted' : 'text-toned'"
            >
              {{ g.title }}
            </h3>
            <p
              v-if="g.note"
              class="mt-0.5 line-clamp-2 text-[0.8125rem] text-muted"
            >
              {{ g.note }}
            </p>
          </div>
          <span class="num flex-none pt-px text-xs whitespace-nowrap text-muted">{{ seatCountText(g) }}</span>
        </div>

        <UButton
          v-if="g.kind === 'hidden' && g.areaId"
          class="mt-2"
          color="neutral"
          variant="outline"
          size="xs"
          icon="i-lucide-eye"
          :loading="busyAreaId === g.areaId"
          @click="$emit('activateArea', g.areaId)"
        >
          Activate this area
        </UButton>

        <div class="mt-4 flex flex-wrap gap-1.5">
          <AdminCatalogSeatTile
            v-for="seat in g.seats"
            :key="seat.id"
            :seat="seat"
            :selected="selectedId === seat.id"
            @select="$emit('select', seat.id)"
          />
          <UTooltip
            v-if="g.kind !== 'hidden'"
            :text="g.kind === 'area' ? `Add a seat to ${g.title}` : 'Add a seat with no area'"
            :delay-duration="150"
          >
            <button
              type="button"
              class="flex size-10 flex-none items-center justify-center rounded-md border border-dashed border-accented text-muted transition-colors hover:border-inverted/60 hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2"
              :aria-label="g.kind === 'area' ? `Add a seat to ${g.title}` : 'Add a seat with no area'"
              @click="$emit('add', g.areaId)"
            >
              <UIcon
                name="i-lucide-plus"
                class="size-4"
              />
            </button>
          </UTooltip>
        </div>
      </section>
    </div>
  </div>
</template>
