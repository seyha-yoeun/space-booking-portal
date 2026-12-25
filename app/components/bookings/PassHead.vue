<script setup lang="ts">
/**
 * Top of the pass (board 4): day, place, address · area, then the seat label
 * set huge in mono with the time and length on the right, over a hairline.
 */
import type { BookingResponse, PlaceDetailResponse } from '#shared/types/api'
import { durationLong, longDay } from './-booking'

const props = defineProps<{
  /** Every seat on this pass (one, or several booked together). */
  bookings: BookingResponse[]
  place: PlaceDetailResponse | null
  area: string | null
}>()

const now = useNow(60_000)

const b = computed(() => props.bookings[0]!)
const tz = computed(() => b.value.seat.timezone)
const labels = computed(() => props.bookings.map(x => x.seat.label).join(', '))
const multi = computed(() => props.bookings.length > 1)
const day = computed(() => longDay(b.value.startAt, tz.value, now.value))
const address = computed(() => [props.place?.address, props.area].filter(Boolean).join(' · '))
</script>

<template>
  <header>
    <p class="text-[0.8125rem] text-muted">
      {{ day }}
    </p>
    <h1 class="mt-1 text-title text-highlighted md:text-[26px] md:leading-8">
      {{ b.seat.placeName }}
    </h1>
    <p
      v-if="address"
      class="mt-0.5 text-[0.8125rem] text-muted"
    >
      {{ address }}
    </p>

    <div class="mt-3.5 flex items-end justify-between gap-4 border-b border-default pb-4 md:mt-6 md:pb-5">
      <div class="min-w-0">
        <p class="text-caption text-muted">
          {{ multi ? 'Seats' : 'Seat' }}
        </p>
        <p
          class="-ml-1 font-mono font-medium tracking-[-0.06em] text-highlighted"
          :class="multi
            ? 'mt-1 text-[44px] leading-[44px] md:text-[60px] md:leading-[60px]'
            : 'text-[84px] leading-[76px] md:text-[112px] md:leading-[100px]'"
        >
          {{ labels }}
        </p>
      </div>
      <div class="flex-none text-right">
        <TimeRange
          :start="b.startAt"
          :end="b.endAt"
          :timezone="tz"
          class="text-[22px] font-medium tracking-[-0.03em] text-highlighted md:text-[26px]"
        />
        <p class="text-[0.8125rem] text-muted">
          {{ durationLong(minutesBetween(b.startAt, b.endAt)) }}
        </p>
      </div>
    </div>
  </header>
</template>
