<script setup lang="ts">
/**
 * What booking a row is about, in mono: "S3 · Orussey Night Desk · 23:15–01:45"
 * (seat and place, then its time in the place's timezone). The booking's day is
 * added when it isn't the row's own day ("Tomorrow", "Tue 29 Dec"). A thin
 * placeholder while it loads; the fallback slot (or nothing) if it can't be read.
 */
import { useBookingContext } from './-alerts'

const props = withDefaults(defineProps<{
  bookingId: string
  /** The row's own day (viewer-local "YYYY-MM-DD"). */
  dayKey?: string
  showSeat?: boolean
  /** One line, cut with an ellipsis (menus); otherwise it wraps. */
  truncate?: boolean
}>(), { dayKey: undefined, showSeat: true, truncate: false })

const now = useNow(60_000)
const context = useBookingContext(() => props.bookingId)

const day = computed(() => {
  const c = context.value
  if (!c || localDateKey(c.startAt, c.timezone) === props.dayKey) return null
  return fmtDay(c.startAt, c.timezone, now.value)
})
/** Each part stays whole when the line wraps on a phone. */
const parts = computed(() => {
  const c = context.value
  if (!c) return []
  return [props.showSeat ? c.seat : null, c.place, day.value, fmtRange(c.startAt, c.endAt, c.timezone)].filter((p): p is string => !!p)
})
const text = computed(() => parts.value.join(' · '))
</script>

<template>
  <USkeleton
    v-if="context === undefined"
    class="my-[3px] h-3 w-44 max-w-full"
  />
  <p
    v-else-if="context"
    class="font-mono text-xs leading-[1.125rem] text-muted"
    :class="truncate && 'truncate'"
    :title="truncate ? text : undefined"
  >
    <template
      v-for="(part, i) in parts"
      :key="i"
    >
      <span v-if="i > 0"> · </span><span class="whitespace-nowrap">{{ part }}</span>
    </template>
  </p>
  <p
    v-else-if="$slots.default"
    class="text-xs leading-[1.125rem] text-muted"
    :class="truncate && 'truncate'"
  >
    <slot />
  </p>
</template>
