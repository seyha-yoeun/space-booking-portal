<script setup lang="ts">
/**
 * A seat on the plan: the only drawn object in Concept A.
 * 56 × 56 (md, desktop), 52 × 52 (sm, phone), 40 × 40 (xs, dense staff maps); radius 6.
 *
 *  free      page colour, control outline, ink label; hover = ink outline
 *  selected  inverted fill (ink in light, near-white in dark), inverted label (aria-pressed)
 *  booked    raised grey fill with a hatch, dimmed label, not interactive
 *  off       dashed outline, dimmed label, wrench: out of service
 */
import type { SeatFeatures } from '#shared/types/api'

export type SeatTileState = 'free' | 'selected' | 'booked' | 'off'

const props = withDefaults(defineProps<{
  label: string
  state?: SeatTileState
  size?: 'xs' | 'sm' | 'md'
  /** Small feature icons under the label (power, window…). */
  features?: SeatFeatures | null
  showFeatures?: boolean
  /** Tooltip: first line (e.g. "W4 · Window, power outlet") and a mono line ("Free 14:00–18:30 today"). */
  hint?: string
  detail?: string
  /** Free seats that cannot be added (limit reached) look free but do not respond. */
  locked?: boolean
}>(), {
  state: 'free',
  size: 'md',
  features: null,
  showFeatures: false,
  hint: undefined,
  detail: undefined,
  locked: false,
})

defineEmits<{ toggle: [] }>()

const interactive = computed(() => (props.state === 'free' || props.state === 'selected') && !props.locked)
const icons = computed(() => (props.showFeatures ? seatFeatures(props.features).slice(0, 3) : []))

const stateLabel = computed(() => ({
  free: 'free',
  selected: 'selected',
  booked: 'booked',
  off: 'out of service',
}[props.state]))

const sizeClass = computed(() => ({
  xs: 'size-10 text-[13px] gap-0.5',
  sm: 'size-[52px] text-[15px] gap-1',
  md: 'size-14 text-[15px] gap-[5px]',
}[props.size]))

const stateClass = computed(() => {
  switch (props.state) {
    case 'selected':
      return 'bg-inverted text-inverted border-inverted active:scale-[0.96]'
    case 'booked':
      return 'bg-elevated border-transparent text-dimmed hatch'
    case 'off':
      return 'bg-default border-dashed border-control text-dimmed'
    default:
      return props.locked
        ? 'bg-default border-control text-default'
        : 'bg-default border-control text-default hover:border-inverted hover:shadow-[0_0_0_1px_var(--ui-border-inverted)] active:scale-[0.96]'
  }
})
</script>

<template>
  <UTooltip
    :disabled="!hint"
    :delay-duration="150"
    :content="{ side: 'bottom', align: 'start', sideOffset: 6 }"
    arrow
  >
    <button
      type="button"
      class="relative flex flex-none flex-col items-center justify-center overflow-hidden rounded-md border font-mono font-medium leading-none tracking-[-0.02em] transition-[background-color,border-color,box-shadow,color,transform] duration-150 ease-out select-none focus-visible:outline-2 focus-visible:outline-offset-2"
      :class="[sizeClass, stateClass, interactive ? 'cursor-pointer' : 'cursor-default']"
      :aria-pressed="state === 'selected' || state === 'free' ? state === 'selected' : undefined"
      :aria-disabled="!interactive || undefined"
      :aria-label="`Seat ${label}, ${stateLabel}${hint ? `. ${hint}` : ''}`"
      @click="interactive && $emit('toggle')"
    >
      <span>{{ label }}</span>
      <span
        v-if="state === 'off'"
        class="flex h-[11px] items-center"
      >
        <UIcon
          name="i-lucide-wrench"
          class="size-2.5"
        />
      </span>
      <span
        v-else-if="icons.length"
        class="flex h-[11px] items-center gap-[3px]"
        :class="state === 'selected' ? 'text-inverted/60' : 'text-muted'"
      >
        <UIcon
          v-for="f in icons"
          :key="f.key"
          :name="f.icon"
          class="size-2.5"
        />
      </span>
    </button>

    <template #content>
      <div class="max-w-56">
        <p class="font-medium">
          {{ hint }}
        </p>
        <p
          v-if="detail"
          class="font-mono opacity-70"
        >
          {{ detail }}
        </p>
      </div>
    </template>
  </UTooltip>
</template>
