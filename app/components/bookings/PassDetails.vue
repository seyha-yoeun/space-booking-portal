<script setup lang="ts">
/** The pass's small print: reference, when and how it was booked, extensions, and its history. */
import type { BookingPolicy, BookingResponse } from '#shared/types/api'
import type { ActivityEntry, CheckInWindow } from './-booking'

const props = defineProps<{
  booking: BookingResponse
  policy: BookingPolicy
  window: CheckInWindow
  /** Seats of the same booking that are no longer on this pass (cancelled or moved alone). */
  others: BookingResponse[]
  history: ActivityEntry[]
}>()

const tz = computed(() => props.booking.seat.timezone)
const reference = computed(() => props.booking.id.slice(0, 8).toUpperCase())
</script>

<template>
  <div class="flex flex-col gap-8">
    <section aria-labelledby="pass-details">
      <h2
        id="pass-details"
        class="text-sm font-semibold text-highlighted"
      >
        Details
      </h2>
      <PropertyList
        class="mt-2 text-[0.8125rem]"
        label-width="128px"
      >
        <PropertyRow label="Reference">
          <span class="font-mono">{{ reference }}</span>
        </PropertyRow>
        <PropertyRow label="Booked on">
          {{ fmtDateTime(booking.createdAt, tz) }}
        </PropertyRow>
        <PropertyRow label="Booked through">
          {{ BOOKING_SOURCE[booking.source] }}
        </PropertyRow>
        <PropertyRow label="Check-in window">
          <span class="font-mono">{{ fmtTime(new Date(window.opensAt), tz) }}–{{ fmtTime(new Date(window.closesAt), tz) }}</span>
        </PropertyRow>
        <PropertyRow label="Extensions used">
          <span class="num">{{ booking.extensionCount }} of {{ policy.maxExtensions }}</span>
        </PropertyRow>
        <PropertyRow
          v-if="others.length"
          label="Booked together"
        >
          <NuxtLink
            v-for="o in others"
            :key="o.id"
            :to="`/bookings/${o.id}`"
            class="inline-flex items-center gap-1.5 rounded-sm underline decoration-accented underline-offset-4 hover:decoration-current"
          >
            <span class="font-mono">{{ o.seat.label }}</span>
            <span class="text-muted">{{ BOOKING_STATUS[o.status].member }}</span>
          </NuxtLink>
        </PropertyRow>
      </PropertyList>
    </section>

    <section
      v-if="history.length"
      aria-labelledby="pass-history"
    >
      <h2
        id="pass-history"
        class="text-sm font-semibold text-highlighted"
      >
        History
      </h2>
      <ActivityTimeline
        class="mt-3"
        :items="history"
        :timezone="tz"
      >
        <template #default="{ item }">
          <AlertsActivitySentence
            :item="item.item"
            :labels="item.labels"
          />
        </template>
      </ActivityTimeline>
    </section>
  </div>
</template>
