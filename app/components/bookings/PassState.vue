<script setup lang="ts">
/**
 * The live state line of the pass (board 4): "● Check-in is open · 11 min
 * left", one sentence on what to do, and a thin bar for the time remaining.
 * For the phases before the booking is finished; overdue and finished
 * bookings have their own blocks.
 */
import type { BookingPolicy, BookingResponse } from '#shared/types/api'
import { timeLeft, type CheckInWindow, type Phase } from './-booking'

const props = defineProps<{
  phase: Phase
  booking: BookingResponse
  window: CheckInWindow
  policy: BookingPolicy
  checkedInAt: string | null
}>()

// The pass's fastest clock lives here, with the countdown and the bar it moves.
const now = useNow(5_000)

const tz = computed(() => props.booking.seat.timezone)
const t = computed(() => now.value.getTime())
const start = computed(() => Date.parse(props.booking.startAt))
const end = computed(() => Date.parse(props.booking.endAt))
const at = (ms: number) => fmtTime(new Date(ms), tz.value)

interface View { tone: StateTone, title: string, aside?: string, sub: string, bar?: number }

const view = computed<View>(() => {
  const opens = props.window.opensAt
  const closes = props.window.closesAt
  switch (props.phase) {
    case 'upcoming': {
      const wait = opens - t.value
      return {
        tone: 'reserved',
        title: `Check-in opens at ${at(opens)}`,
        aside: wait < HOUR ? `in ${timeLeft(wait)}` : undefined,
        sub: `Check in at the front desk between ${at(opens)} and ${at(closes)}.`,
      }
    }
    case 'checkin':
      return {
        tone: 'reserved',
        title: 'Check-in is open',
        aside: `${timeLeft(closes - t.value)} left`,
        sub: `Scan before ${at(closes)} or the seat is released.`,
        bar: (closes - t.value) / (closes - opens),
      }
    case 'late':
      return {
        tone: 'missed',
        title: 'Check-in has closed',
        sub: `No one checked in by ${at(closes)}, so the seat is being released.`,
      }
    case 'in': {
      const soon = end.value - t.value <= props.policy.checkoutReminderMinutes * MINUTE
      const since = props.checkedInAt ? `Checked in at ${fmtTime(props.checkedInAt, tz.value)}. ` : ''
      return {
        tone: 'active',
        title: 'In your seat',
        aside: `ends in ${timeLeft(end.value - t.value)}`,
        sub: soon
          ? `Ends at ${fmtTime(props.booking.endAt, tz.value)}. Extend now, or check out at the desk when you leave.`
          : `${since}Show the code below at the desk when you leave.`,
        bar: (end.value - t.value) / (end.value - start.value),
      }
    }
    default:
      return {
        tone: 'active',
        title: 'Time to check out',
        aside: `ended ${fmtTime(props.booking.endAt, tz.value)}`,
        sub: 'Your booking has ended. Check out at the front desk so the seat can be used.',
      }
  }
})

const percent = computed(() => (view.value.bar === undefined ? null : Math.round(Math.min(1, Math.max(0, view.value.bar)) * 100)))
</script>

<template>
  <div
    role="status"
    aria-live="polite"
  >
    <div class="flex items-baseline justify-between gap-4">
      <p class="flex items-center gap-2 text-[0.9375rem] font-semibold text-highlighted">
        <span
          class="size-[7px] flex-none rounded-full"
          :class="TONE[view.tone].mark"
          aria-hidden="true"
        />
        {{ view.title }}
      </p>
      <p
        v-if="view.aside"
        class="flex-none font-mono text-[0.9375rem] font-medium text-highlighted"
      >
        {{ view.aside }}
      </p>
    </div>
    <p class="mt-0.5 text-[0.8125rem] text-muted">
      {{ view.sub }}
    </p>
    <div
      v-if="percent !== null"
      class="mt-3 h-[3px] overflow-hidden rounded-full bg-accented"
      role="progressbar"
      :aria-valuenow="percent"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-label="phase === 'checkin' ? 'Check-in time remaining' : 'Booking time remaining'"
    >
      <div
        class="h-full rounded-full transition-[width] duration-200"
        :class="TONE[view.tone].mark"
        :style="{ width: `${percent}%` }"
      />
    </div>
  </div>
</template>
