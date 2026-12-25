<script setup lang="ts">
/**
 * One event on the member's bookings ("You booked A2, A3", "Staff checked you
 * in to S5"), with the booking's place and time underneath and the stamp on
 * the right. `labels` covers every seat of a multi-seat booking when the event
 * was recorded once per seat. The row opens the booking.
 */
import type { ActivityItem } from '#shared/types/api'
import { EVENT_TONE, VIEWER_TZ } from './-alerts'

const props = defineProps<{ item: ActivityItem, labels: string[] }>()

const dayKey = computed(() => localDateKey(props.item.createdAt, VIEWER_TZ))
</script>

<template>
  <NuxtLink
    :to="`/bookings/${item.bookingId}`"
    class="group -mx-2 grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-3 rounded-md px-2 py-3 transition-colors duration-150 hover:bg-muted focus-visible:outline-offset-0 md:gap-x-4"
  >
    <AlertsIconCircle
      :icon="EVENT_TYPE[item.type].icon"
      :tone="EVENT_TONE[item.type]"
      class="row-span-2"
    />
    <p class="min-w-0 pt-0.5 text-sm leading-5 text-toned [&_b]:font-medium [&_b]:text-highlighted">
      <AlertsActivitySentence
        :item="item"
        :labels="labels"
      />
    </p>
    <span class="flex items-center gap-2 justify-self-end pt-0.5">
      <AlertsRowTime :at="item.createdAt" />
      <UIcon
        name="i-lucide-chevron-right"
        class="-mr-1 hidden size-4 text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 md:block"
        aria-hidden="true"
      />
    </span>
    <AlertsBookingContext
      :booking-id="item.bookingId"
      :day-key="dayKey"
      :show-seat="false"
      class="col-span-2 col-start-2 mt-0.5"
    >
      {{ item.placeName }}
    </AlertsBookingContext>
  </NuxtLink>
</template>
