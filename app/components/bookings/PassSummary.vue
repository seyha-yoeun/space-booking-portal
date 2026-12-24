<script setup lang="ts">
/** A calm account of a finished booking: when you came and left, or why it ended. */
import type { ActivityActor, AttendanceMethod, BookingPolicy, BookingResponse } from '#shared/types/api'

const props = defineProps<{
  booking: BookingResponse
  policy: BookingPolicy
  /** Who cancelled, from the activity trail, when known. */
  cancelledBy: ActivityActor | null
}>()

const tz = computed(() => props.booking.seat.timezone)

const how = (method: AttendanceMethod | null) => (method === 'MANUAL' ? 'by staff at the desk' : method === 'QR' ? 'with your code' : '')
const stamp = (at: string) => fmtTime(at, tz.value)

const lines = computed<string[]>(() => {
  const b = props.booking
  switch (b.status) {
    case 'COMPLETED':
      return [
        b.checkedInAt ? `Checked in at ${stamp(b.checkedInAt)} ${how(b.checkInMethod)}.` : '',
        b.checkedOutAt ? `Checked out at ${stamp(b.checkedOutAt)} ${how(b.checkOutMethod)}.` : '',
      ].filter(Boolean)
    case 'CANCELLED': {
      const who = props.cancelledBy === 'SELF'
        ? 'You cancelled this booking'
        : props.cancelledBy === 'SYSTEM'
          ? 'This booking was cancelled because the place or seat changed'
          : props.cancelledBy === 'OTHER_USER' ? 'Staff cancelled this booking' : 'This booking was cancelled'
      const when = b.cancelledAt ? ` on ${fmtDateTime(b.cancelledAt, tz.value)}` : ''
      return [`${who}${when}. The seat was released.`]
    }
    default:
      return [`You didn’t check in within ${props.policy.checkinGraceMinutes} minutes of the start, so the seat was released. This counts as a missed booking.`]
  }
})
</script>

<template>
  <div>
    <StatusDot
      :status="booking.status"
      class="text-[0.9375rem] font-semibold text-highlighted"
    />
    <p
      v-for="line in lines"
      :key="line"
      class="mt-1 text-[0.8125rem] leading-5 text-toned"
    >
      {{ line }}
    </p>
    <blockquote
      v-if="booking.status === 'CANCELLED' && booking.cancelReason"
      class="mt-2 border-l-2 border-accented pl-3 text-[0.8125rem] leading-5 text-toned"
    >
      <span class="sr-only">Reason: </span>{{ booking.cancelReason }}
    </blockquote>
  </div>
</template>
