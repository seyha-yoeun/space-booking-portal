<script setup lang="ts">
/**
 * The member's most urgent booking as one quiet hairline row linking to its
 * pass: "Today · Orussey Night Desk · S3 · 19:00–21:00 · Check-in opens 18:45".
 * Owns its clock, so the countdown re-renders this row only.
 */
import type { BookingPolicy, BookingResponse } from '#shared/types/api'
import { liveLine } from '~/components/bookings/-booking'
import { dayWords } from './-format'

const props = defineProps<{ booking: BookingResponse, policy: BookingPolicy }>()

const now = useNow(15_000)
const tz = computed(() => props.booking.seat.timezone)
const day = useStableComputed(() => {
  const key = localDateKey(props.booking.startAt, tz.value)
  const today = localDateKey(now.value, tz.value)
  if (key === today) return 'Today'
  return key === addDaysToKey(today, 1) ? 'Tomorrow' : dayWords(key).short
})
const line = useStableComputed(() => liveLine(props.booking, props.policy, now.value))
</script>

<template>
  <NuxtLink
    :to="`/bookings/${booking.id}`"
    class="group -mx-3 flex items-center gap-3 rounded-md px-3 py-3 text-[0.8125rem] text-toned transition-colors duration-150 hover:bg-muted md:text-sm"
    :aria-label="`Your next booking: ${day}, ${booking.seat.placeName}, seat ${booking.seat.label}, ${fmtRange(booking.startAt, booking.endAt, tz)}. ${line.text}. Open the pass.`"
  >
    <StatusDot
      :tone="line.tone"
      class="self-start pt-[7px] sm:self-center sm:pt-0"
    />
    <span class="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2">
      <span class="flex min-w-0 items-center gap-2">
        <span class="flex-none font-medium text-highlighted">{{ day }}</span>
        <span
          class="text-dimmed"
          aria-hidden="true"
        >·</span>
        <span class="truncate">{{ booking.seat.placeName }}</span>
        <span
          class="text-dimmed"
          aria-hidden="true"
        >·</span>
        <span class="flex-none font-mono text-highlighted">{{ booking.seat.label }}</span>
      </span>
      <span class="flex flex-none items-center gap-2">
        <span
          class="hidden text-dimmed sm:inline"
          aria-hidden="true"
        >·</span>
        <TimeRange
          :start="booking.startAt"
          :end="booking.endAt"
          :timezone="tz"
        />
        <span
          class="text-dimmed"
          aria-hidden="true"
        >·</span>
        <span :class="line.urgent ? `${TONE[line.tone].text} font-medium` : 'text-muted'">{{ line.text }}</span>
      </span>
    </span>
    <UIcon
      name="i-lucide-arrow-right"
      class="size-4 flex-none text-muted transition-transform duration-150 group-hover:translate-x-0.5"
    />
  </NuxtLink>
</template>
