<script setup lang="ts">
/**
 * One area of the plan: name, "Floor 2 · description", "4 free", and its
 * seats. Hovering or focusing a seat asks for its day (`inspect`) so the
 * tooltip can say when it is free.
 */
import type { PlanArea } from './-plan'
import { matchesFilters } from './-plan'

const props = defineProps<{
  area: PlanArea
  selected: readonly string[]
  /** No more seats can be added: free seats look free but do not respond. */
  locked: boolean
  filters: readonly string[]
  details: Readonly<Record<string, string>>
  size: 'sm' | 'md'
}>()

defineEmits<{ toggle: [id: string], inspect: [id: string] }>()

function tileState(id: string, state: 'free' | 'booked' | 'off') {
  return state === 'free' && props.selected.includes(id) ? 'selected' : state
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
      <div
        v-for="s in area.seats"
        :key="s.id"
        class="transition-opacity duration-150"
        :class="s.state === 'free' && !selected.includes(s.id) && !matchesFilters(s, filters) ? 'opacity-35' : ''"
        @pointerenter="$emit('inspect', s.id)"
        @focusin="$emit('inspect', s.id)"
      >
        <SeatTile
          :label="s.label"
          :state="tileState(s.id, s.state)"
          :size="size"
          :features="null"
          :hint="s.hint"
          :detail="details[s.id]"
          :locked="locked && !selected.includes(s.id)"
          @toggle="$emit('toggle', s.id)"
        />
      </div>
    </div>
  </section>
</template>
