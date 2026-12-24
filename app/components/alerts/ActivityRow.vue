<script setup lang="ts">
/**
 * One event on the member's bookings ("You booked A2, A3 · Bassac Riverside
 * Reading Room"), linking to the booking. `labels` covers every seat of a
 * multi-seat booking when the event was recorded once per seat.
 */
import type { ActivityItem } from '#shared/types/api'

const props = defineProps<{ item: ActivityItem, labels: string[], now: Date }>()

const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone
const stamp = computed(() => `${fmtDay(props.item.createdAt, viewerTz, props.now)} ${fmtTime(props.item.createdAt, viewerTz)}`)
</script>

<template>
  <NuxtLink
    :to="`/bookings/${item.bookingId}`"
    class="group grid grid-cols-[1.5rem_minmax(0,1fr)_1rem] items-start gap-x-3 border-b border-default py-4 transition-colors duration-150 hover:bg-muted focus-visible:outline-offset-0 md:gap-x-4"
  >
    <UIcon
      :name="EVENT_TYPE[item.type].icon"
      class="mt-0.5 size-[18px] text-muted"
    />
    <span class="min-w-0">
      <span class="block text-[0.9375rem] text-toned [&_b]:font-medium [&_b]:text-highlighted">
        <AlertsActivitySentence
          :item="item"
          :labels="labels"
          show-place
        />
      </span>
      <time
        :datetime="item.createdAt"
        class="mt-1 block font-mono text-xs text-muted"
      >{{ stamp }}</time>
    </span>
    <UIcon
      name="i-lucide-chevron-right"
      class="mt-1 size-4 text-muted transition-colors group-hover:text-default"
    />
  </NuxtLink>
</template>
