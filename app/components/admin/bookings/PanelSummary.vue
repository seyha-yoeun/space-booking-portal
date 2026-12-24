<script setup lang="ts">
/**
 * Top of the booking panel: the seat, big, with place · area; then either an
 * InlineAlert carrying the actions the backend allows for a state that needs
 * doing (overdue, not checked in), or the state and its live note.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import type { AdminBookingDetailResponse, BookingPolicy } from '#shared/types/api'
import { checkInCloses, checkInOpens, firstName, isLate, liveNote, overdueSince } from './model'

export type BookingAction = 'resolve' | 'checkIn' | 'checkOut' | 'cancel'

const props = defineProps<{
  booking: AdminBookingDetailResponse
  policy: BookingPolicy
  memberName: string | null
  area: string | null
  now: Date
  /** The action in flight, if any. */
  busy: BookingAction | null
}>()

const emit = defineEmits<{ action: [action: BookingAction], memberBookings: [] }>()

const toast = useToast()
const tz = computed(() => props.booking.seat.timezone)
const seat = computed(() => props.booking.seat.label)
const first = computed(() => firstName(props.memberName))
const late = computed(() => isLate(props.booking, props.now))
const note = computed(() => liveNote(props.booking, props.now, props.policy))

const overdueAt = computed(() => {
  const ev = [...props.booking.events].reverse().find(e => e.type === 'OVERDUE')
  return ev ? ev.createdAt : overdueSince(props.booking, props.policy).toISOString()
})
const closes = computed(() => checkInCloses(props.booking, props.policy))
/** Manual check-in is offered once a QR would work (the API itself has no window for staff). */
const canCheckIn = computed(() => props.booking.status === 'PENDING' && checkInOpens(props.booking).getTime() <= props.now.getTime())

const menu = computed<DropdownMenuItem[][]>(() => {
  const actions: DropdownMenuItem[] = []
  const s = props.booking.status
  if (s === 'PENDING' && canCheckIn.value && !late.value) actions.push({ label: 'Check in manually', icon: 'i-lucide-log-in', onSelect: () => emit('action', 'checkIn') })
  if (s === 'CHECKED_IN') actions.push({ label: 'Check out manually', icon: 'i-lucide-log-out', onSelect: () => emit('action', 'checkOut') })
  if (s === 'PENDING') actions.push({ label: 'Cancel booking', icon: 'i-lucide-ban', color: 'error', onSelect: () => emit('action', 'cancel') })
  const general: DropdownMenuItem[] = [
    { label: 'Member’s bookings', icon: 'i-lucide-list-filter', onSelect: () => emit('memberBookings') },
    { label: 'Open member', icon: 'i-lucide-user', to: `/admin/users?id=${props.booking.userId}` },
    { label: 'Copy booking ID', icon: 'i-lucide-copy', onSelect: () => void copyId() },
  ]
  return actions.length ? [actions, general] : [general]
})

async function copyId() {
  await navigator.clipboard.writeText(props.booking.id)
  toast.add({ title: 'Booking ID copied', icon: 'i-lucide-copy', color: 'neutral' })
}
</script>

<template>
  <div>
    <div class="flex items-baseline gap-2.5">
      <span class="font-mono text-[26px] leading-8 font-medium tracking-[-0.04em] text-highlighted">{{ seat }}</span>
      <span class="min-w-0 truncate text-sm text-toned">{{ booking.seat.placeName }}<template v-if="area"> · {{ area }}</template></span>
    </div>

    <InlineAlert
      v-if="booking.status === 'CHECKOUT_OVERDUE'"
      class="mt-4"
      tone="overdue"
      :title="`Checkout overdue since ${fmtTime(overdueAt, tz)}`"
    >
      The booking ended at <span class="font-mono">{{ fmtTime(booking.endAt, tz) }}</span> and {{ first }} hasn’t checked out,
      so {{ seat }} stays blocked. Resolve it once the seat is free.
      <template #actions>
        <UButton
          size="md"
          icon="i-lucide-check"
          :loading="busy === 'resolve'"
          :disabled="!!busy"
          @click="emit('action', 'resolve')"
        >
          Seat is free
        </UButton>
        <UButton
          size="md"
          color="neutral"
          variant="ghost"
          :loading="busy === 'checkOut'"
          :disabled="!!busy"
          @click="emit('action', 'checkOut')"
        >
          Check out manually
        </UButton>
        <UDropdownMenu :items="menu">
          <UButton
            size="md"
            color="neutral"
            variant="outline"
            icon="i-lucide-ellipsis"
            square
            aria-label="More actions"
          />
        </UDropdownMenu>
      </template>
    </InlineAlert>

    <InlineAlert
      v-else-if="late"
      class="mt-4"
      tone="missed"
      :title="`Not checked in · closes ${fmtTime(closes, tz)}`"
    >
      <template v-if="closes.getTime() > now.getTime()">
        The booking started at <span class="font-mono">{{ fmtTime(booking.startAt, tz) }}</span>. If {{ first }} doesn’t check in by
        <span class="font-mono">{{ fmtTime(closes, tz) }}</span>, it becomes a no-show and {{ seat }} is released.
      </template>
      <template v-else>
        Check-in closed at <span class="font-mono">{{ fmtTime(closes, tz) }}</span>. The booking becomes a no-show within a minute and {{ seat }} is released.
      </template>
      <template #actions>
        <UButton
          size="md"
          icon="i-lucide-log-in"
          :loading="busy === 'checkIn'"
          :disabled="!!busy"
          @click="emit('action', 'checkIn')"
        >
          Check in manually
        </UButton>
        <UDropdownMenu :items="menu">
          <UButton
            size="md"
            color="neutral"
            variant="outline"
            icon="i-lucide-ellipsis"
            square
            aria-label="More actions"
          />
        </UDropdownMenu>
      </template>
    </InlineAlert>

    <div
      v-else
      class="mt-3 flex items-center gap-2.5"
    >
      <StatusChip :status="booking.status" />
      <span
        class="min-w-0 truncate"
        :class="note.tone ? TONE[note.tone].text : 'text-toned'"
      >{{ note.text }}</span>
      <UDropdownMenu
        :items="menu"
        :content="{ align: 'end' }"
      >
        <UButton
          class="ml-auto"
          size="md"
          color="neutral"
          variant="outline"
          icon="i-lucide-ellipsis"
          square
          :loading="!!busy"
          aria-label="More actions"
        />
      </UDropdownMenu>
    </div>
  </div>
</template>
