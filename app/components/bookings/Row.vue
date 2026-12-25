<script setup lang="ts">
/**
 * One booking in the member's list, drawn as a hairline row: seat labels in
 * mono, the day, place, time, and the one thing to know now
 * ("Check in now · 11 min left"). Opens the pass. Owns its clock, so a
 * countdown re-renders this row only; the list re-renders when it reorders.
 */
import type { BookingPolicy } from '#shared/types/api'
import { durationLong, liveLine, longDay, type BookingGroup } from './-booking'

const props = defineProps<{
  group: BookingGroup
  policy: BookingPolicy
}>()

const now = useNow(15_000)

const b = computed(() => props.group.primary)
const tz = computed(() => b.value.seat.timezone)
const multi = computed(() => props.group.labels.length > 1)
const line = useStableComputed(() => liveLine(b.value, props.policy, now.value))
const day = computed(() => longDay(b.value.startAt, tz.value, now.value))
const shortDay = computed(() => fmtDay(b.value.startAt, tz.value, now.value))
const duration = computed(() => durationLong(minutesBetween(b.value.startAt, b.value.endAt)))
const label = computed(() =>
  `${props.group.labels.join(', ')}, ${b.value.seat.placeName}, ${day.value}, ${fmtRange(b.value.startAt, b.value.endAt, tz.value)}. ${line.value.text}`,
)
</script>

<template>
  <NuxtLink
    :to="`/bookings/${b.id}`"
    :aria-label="label"
    class="group grid grid-cols-[4.25rem_minmax(0,1fr)_1rem] items-center gap-x-4 border-b border-default py-4 transition-colors duration-150 hover:bg-muted focus-visible:outline-offset-0 md:grid-cols-[7rem_minmax(0,1fr)_10rem_minmax(0,15rem)_1rem] md:gap-x-6 md:py-5"
  >
    <span
      class="truncate font-mono leading-none font-medium tracking-[-0.04em] text-highlighted"
      :class="multi ? 'text-lg md:text-xl' : 'text-[26px] md:text-[30px]'"
    >{{ group.labels.join(', ') }}</span>

    <span class="min-w-0">
      <span class="block truncate text-[0.8125rem] text-muted">
        <span class="hidden md:inline">{{ day }}</span><span class="md:hidden">{{ shortDay }} · <TimeRange
          :start="b.startAt"
          :end="b.endAt"
          :timezone="tz"
          class="text-toned"
        /></span>
      </span>
      <span class="mt-0.5 block truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-highlighted">{{ b.seat.placeName }}</span>
      <span class="mt-1.5 block md:hidden">
        <StatusDot
          :tone="line.tone"
          :label="line.text"
          class="text-[0.8125rem]"
          :class="line.urgent ? TONE[line.tone].text + ' font-medium' : 'text-toned'"
        />
      </span>
    </span>

    <span class="hidden md:block">
      <TimeRange
        :start="b.startAt"
        :end="b.endAt"
        :timezone="tz"
        class="text-[0.9375rem] text-highlighted"
      />
      <span class="mt-0.5 block text-[0.8125rem] text-muted">{{ duration }}</span>
    </span>

    <span class="hidden min-w-0 md:block">
      <StatusDot
        :tone="line.tone"
        :label="line.text"
        class="text-sm"
        :class="line.urgent ? TONE[line.tone].text + ' font-medium' : 'text-toned'"
      />
    </span>

    <UIcon
      name="i-lucide-chevron-right"
      class="size-4 text-muted transition-colors group-hover:text-default"
    />
  </NuxtLink>
</template>
