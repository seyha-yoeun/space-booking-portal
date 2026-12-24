<script setup lang="ts">
/** The dense alternative to the plan for big places: one 38 px row per seat, grouped by area. */
import type { SeatGroup } from './SeatPlan.vue'
import { seatCountText } from './SeatPlan.vue'

defineProps<{
  groups: SeatGroup[]
  selectedId: string | null
}>()

defineEmits<{
  select: [seatId: string]
  add: [areaId: string | null]
}>()

const sm = useMediaQuery('(min-width: 640px)')
const cols = computed(() => (sm.value ? '16px 72px minmax(0,1fr) 112px' : '16px 64px minmax(0,1fr)'))
const featureText = (features: Parameters<typeof seatFeatures>[0]) => seatFeatures(features).map(f => f.short).join(' · ')
</script>

<template>
  <div>
    <ConsoleGroup
      v-for="g in groups"
      :key="g.key"
      :title="g.title"
    >
      <template v-if="g.seats.length">
        <ConsoleRow
          v-for="seat in g.seats"
          :key="seat.id"
          :cols="cols"
          :selected="selectedId === seat.id"
          @select="$emit('select', seat.id)"
        >
          <UIcon
            :name="SEAT_STATUS[seat.status].icon"
            class="size-3.5"
            :class="seat.status === 'ACTIVE' ? 'text-muted' : 'text-toned'"
          />
          <span
            class="font-mono font-medium"
            :class="seat.status === 'ACTIVE' ? 'text-highlighted' : 'text-toned'"
          >{{ seat.label }}</span>
          <span class="truncate">{{ featureText(seat.features) || '—' }}</span>
          <span
            class="hidden sm:block"
            :class="seat.status === 'ACTIVE' ? 'text-muted' : 'text-default'"
          >{{ SEAT_STATUS[seat.status].staff }}</span>
        </ConsoleRow>
      </template>
      <div class="flex min-h-[38px] items-center justify-between gap-3 border-b border-default px-4">
        <span class="num text-xs text-muted">{{ seatCountText(g) }}</span>
        <UButton
          v-if="g.kind !== 'hidden'"
          color="neutral"
          variant="ghost"
          size="xs"
          icon="i-lucide-plus"
          @click="$emit('add', g.areaId)"
        >
          Add seat<span class="sr-only"> to {{ g.title }}</span>
        </UButton>
      </div>
    </ConsoleGroup>
  </div>
</template>
