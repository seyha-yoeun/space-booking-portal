<script setup lang="ts">
/**
 * A seat on the staff floor plan. Same drawing as the shared SeatTile (xs,
 * 40 × 40, radius 6), but staff can select any seat, including ones out of
 * service, and the mark tells maintenance (wrench) from unavailable (slash).
 *
 *   ACTIVE                    free tile
 *   MAINTENANCE/UNAVAILABLE   dashed outline, dimmed label, status icon
 *   selected                  ink fill
 */
import type { SeatResponse } from '#shared/types/api'

const props = defineProps<{
  seat: SeatResponse
  selected?: boolean
}>()

defineEmits<{ select: [] }>()

const off = computed(() => props.seat.status !== 'ACTIVE')
const features = computed(() => seatFeatures(props.seat.features))
const hint = computed(() => [props.seat.label, ...features.value.map(f => f.label)].join(' · '))

const stateClass = computed(() => {
  if (props.selected) return 'bg-inverted text-inverted border-inverted'
  if (off.value) return 'bg-default border-dashed border-accented text-dimmed hover:border-inverted/60 hover:text-toned'
  return 'bg-default border-accented text-default hover:border-inverted hover:shadow-[0_0_0_1px_var(--ui-border-inverted)]'
})
</script>

<template>
  <UTooltip
    :delay-duration="150"
    :content="{ side: 'bottom', align: 'start', sideOffset: 6 }"
    arrow
  >
    <button
      type="button"
      class="relative flex size-10 flex-none cursor-pointer flex-col items-center justify-center gap-0.5 overflow-hidden rounded-md border font-mono text-[13px] leading-none font-medium tracking-[-0.02em] transition-[background-color,border-color,box-shadow,color] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2"
      :class="stateClass"
      :aria-pressed="selected"
      :aria-label="`Seat ${seat.label}, ${SEAT_STATUS[seat.status].staff.toLowerCase()}`"
      @click="$emit('select')"
    >
      <span class="max-w-full truncate px-0.5">{{ seat.label }}</span>
      <UIcon
        v-if="off"
        :name="SEAT_STATUS[seat.status].icon"
        class="size-2.5"
      />
    </button>

    <template #content>
      <div class="max-w-56">
        <p class="font-medium">
          {{ hint }}
        </p>
        <p class="opacity-70">
          {{ SEAT_STATUS[seat.status].staff }}
        </p>
      </div>
    </template>
  </UTooltip>
</template>
