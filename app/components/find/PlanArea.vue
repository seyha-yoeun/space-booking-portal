<script setup lang="ts">
/**
 * One area of the plan: name, "Floor 2 · description", "4 free", and its
 * seats. Takes the area's own selection as a primitive (`selected`), so
 * choosing a seat elsewhere does not re-render this area.
 */
import type { SeatTileState } from '~/components/SeatTile.vue'
import type { PlanArea, PlanSeat } from './-plan'
import { matchesFilters } from './-plan'

const props = defineProps<{
  area: PlanArea
  /** Ids of the selected seats in this area, comma-joined ('' for none). */
  selected: string
  /** No more seats can be added: free seats look free but do not respond. */
  locked: boolean
  filters: readonly string[]
  size: 'sm' | 'md'
}>()

defineEmits<{ toggle: [id: string] }>()

const chosen = computed(() => new Set(props.selected ? props.selected.split(',') : []))

function tileState(s: PlanSeat): SeatTileState {
  return s.state === 'free' && chosen.value.has(s.id) ? 'selected' : s.state
}
</script>

<template>
  <section
    class="border-t border-default px-5 pt-4 pb-5 md:flex-auto md:border-l md:px-6 md:pt-5 md:pb-6"
    :aria-labelledby="`area-${area.key}`"
  >
    <div class="flex items-baseline justify-between gap-4">
      <h3
        :id="`area-${area.key}`"
        class="text-sm font-semibold tracking-[-0.01em] text-highlighted"
      >
        {{ area.name }}
      </h3>
      <span class="flex-none text-[0.8125rem] text-muted num">{{ area.free }} free</span>
    </div>
    <p
      v-if="area.note"
      class="mt-0.5 text-[0.8125rem] text-muted"
    >
      {{ area.note }}
    </p>
    <div
      class="mt-3 flex flex-wrap gap-1.5 md:mt-[18px] md:grid md:grid-cols-[repeat(var(--cols),3.5rem)] md:gap-2"
      :style="{ '--cols': area.columns }"
    >
      <FindPlanSeat
        v-for="s in area.seats"
        :id="s.id"
        :key="s.id"
        :label="s.label"
        :state="tileState(s)"
        :hint="s.hint"
        :size="size"
        :locked="locked && !chosen.has(s.id)"
        :dimmed="s.state === 'free' && !chosen.has(s.id) && !matchesFilters(s, filters)"
        @toggle="$emit('toggle', $event)"
      />
    </div>
  </section>
</template>
