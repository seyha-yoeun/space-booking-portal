<script setup lang="ts">
/**
 * The seat plan: areas side by side in one outlined container on tablet and
 * desktop (hairlines between columns, wrapping by width), stacked full-width
 * sections on a phone. Each area gets only its own selection, as a string,
 * so a click re-renders the area it happened in.
 */
import type { PlanArea } from './-plan'

const props = defineProps<{
  areas: PlanArea[]
  selected: readonly string[]
  locked: boolean
  filters: readonly string[]
  /** A new window is loading: keep the plan, quietly. */
  busy: boolean
}>()

defineEmits<{ toggle: [id: string] }>()

const desktop = useMediaQuery('(min-width: 768px)')

/** Area key → its selected seat ids, comma-joined. */
const selectedByArea = computed(() => {
  const chosen = new Set(props.selected)
  return new Map(props.areas.map(a => [a.key, a.seats.filter(s => chosen.has(s.id)).map(s => s.id).join(',')]))
})
</script>

<template>
  <div
    class="-mx-5 transition-opacity duration-150 md:mx-0 md:overflow-hidden md:rounded-lg md:border md:border-accented"
    :class="busy ? 'pointer-events-none opacity-60' : ''"
    :aria-busy="busy"
  >
    <div class="md:-mt-px md:-ml-px md:flex md:flex-wrap">
      <FindPlanArea
        v-for="a in areas"
        :key="a.key"
        :area="a"
        :selected="selectedByArea.get(a.key) ?? ''"
        :locked="locked"
        :filters="filters"
        :size="desktop ? 'md' : 'sm'"
        @toggle="$emit('toggle', $event)"
      />
    </div>
  </div>
</template>
