<script setup lang="ts">
/**
 * The seat plan: areas side by side in one outlined container on tablet and
 * desktop (hairlines between columns, wrapping by width), stacked full-width
 * sections on a phone.
 */
import type { PlanArea } from './-plan'

defineProps<{
  areas: PlanArea[]
  selected: readonly string[]
  locked: boolean
  filters: readonly string[]
  details: Readonly<Record<string, string>>
  /** A new window is loading: keep the plan, quietly. */
  busy: boolean
}>()

defineEmits<{ toggle: [id: string], inspect: [id: string] }>()

const desktop = useMediaQuery('(min-width: 768px)')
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
        :selected="selected"
        :locked="locked"
        :filters="filters"
        :details="details"
        :size="desktop ? 'md' : 'sm'"
        @toggle="$emit('toggle', $event)"
        @inspect="$emit('inspect', $event)"
      />
    </div>
  </div>
</template>
