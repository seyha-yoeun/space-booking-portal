<script setup lang="ts">
/**
 * The day choice: "Today 4 · Sat 5 · Sun 6 …". Closed days are struck through
 * and cannot be chosen. With `visible`, at most that many days show at once
 * and small arrows page through the rest (desktop); without it the strip
 * scrolls sideways (phone sheet).
 */
import type { DayOption } from '#shared/utils/slots'
import { dayWords } from './-format'

const props = withDefaults(defineProps<{
  days: DayOption[]
  todayKey: string
  visible?: number
  size?: 'sm' | 'md'
}>(), { visible: undefined, size: 'md' })

const model = defineModel<string>({ required: true })

const offset = ref(0)
const paged = computed(() => props.visible !== undefined && props.days.length > props.visible)
const maxOffset = computed(() => (props.visible === undefined ? 0 : Math.max(0, props.days.length - props.visible)))
const shown = computed(() => (paged.value ? props.days.slice(offset.value, offset.value + props.visible!) : props.days))

// Keep the chosen day in view (e.g. a shared link to the last bookable day).
watch([model, () => props.days], () => {
  if (!paged.value) return
  const i = props.days.findIndex(d => d.key === model.value)
  if (i < 0) return
  if (i < offset.value) offset.value = i
  else if (i >= offset.value + props.visible!) offset.value = Math.min(maxOffset.value, i - props.visible! + 1)
}, { immediate: true })

function page(dir: 1 | -1) {
  offset.value = Math.min(maxOffset.value, Math.max(0, offset.value + dir * props.visible!))
}

const cells = computed(() => shown.value.map((d) => {
  const w = dayWords(d.key)
  return {
    ...d,
    top: d.key === props.todayKey ? 'Today' : w.weekday,
    num: w.day,
    label: `${w.long}${d.open ? '' : `, closed${d.reason && d.reason !== 'Closed' ? `: ${d.reason}` : ''}`}`,
  }
}))
</script>

<template>
  <div class="flex items-center gap-0.5">
    <UButton
      v-if="paged"
      color="neutral"
      variant="ghost"
      size="sm"
      icon="i-lucide-chevron-left"
      square
      aria-label="Earlier days"
      :disabled="offset === 0"
      class="flex-none"
      @click="page(-1)"
    />
    <div
      role="group"
      aria-label="Day"
      class="flex gap-0.5"
      :class="visible === undefined ? '-mx-5 snap-x overflow-x-auto px-5 [scrollbar-width:none]' : ''"
    >
      <UTooltip
        v-for="d in cells"
        :key="d.key"
        :text="d.open ? undefined : (d.reason ?? 'Closed')"
        :disabled="d.open"
        :delay-duration="150"
      >
        <button
          type="button"
          class="flex flex-none snap-start flex-col items-center justify-center gap-0.5 rounded-md transition-colors duration-150"
          :class="[
            size === 'md' ? 'h-14 w-14 xl:w-[62px]' : 'h-14 w-[52px]',
            d.key === model
              ? 'bg-inverted text-inverted'
              : d.open ? 'text-highlighted hover:bg-elevated' : 'cursor-not-allowed text-dimmed',
          ]"
          :aria-pressed="d.key === model"
          :aria-disabled="!d.open || undefined"
          :aria-label="d.label"
          @click="d.open && (model = d.key)"
        >
          <span
            class="text-xs"
            :class="d.key === model ? 'text-inverted/65' : d.open ? 'text-muted' : 'text-dimmed'"
          >{{ d.top }}</span>
          <span
            class="text-[1.0625rem] leading-6 font-semibold tracking-[-0.02em]"
            :class="d.open ? '' : 'line-through decoration-1'"
          >{{ d.num }}</span>
        </button>
      </UTooltip>
    </div>
    <UButton
      v-if="paged"
      color="neutral"
      variant="ghost"
      size="sm"
      icon="i-lucide-chevron-right"
      square
      aria-label="Later days"
      :disabled="offset >= maxOffset"
      class="flex-none"
      @click="page(1)"
    />
  </div>
</template>
