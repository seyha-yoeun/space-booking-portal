<script setup lang="ts">
/**
 * The booking detail panel (`?id=`): GET /admin/bookings/:id with its events,
 * the member (GET /admin/users/:id), the place's policy, the seat's area, and
 * the member's alerts about this booking. Runs the staff actions and tells the
 * list to refresh after each one, successful or not (a 409 means it changed).
 */
import type { AdminBookingDetailResponse } from '#shared/types/api'
import { api } from '~/api'
import { useBookingDirectory } from './data'
import { firstName, shortDay, shortId } from './model'
import type { BookingAction } from './PanelSummary.vue'

const props = defineProps<{
  id: string | null
  /** Bumped by the list's timer: reload quietly. */
  tick: number
}>()

const emit = defineEmits<{ close: [], changed: [], memberBookings: [userId: string] }>()

const directory = useBookingDirectory()
const now = useNow(30_000)
const confirm = useConfirm()
const { run } = useAction()

const detail = useLoader<AdminBookingDetailResponse | null>(
  () => (props.id ? api.admin.bookings.get(props.id) : Promise.resolve(null)),
  { watch: [() => props.id] },
)
const booking = computed(() => (detail.data.value && detail.data.value.id === props.id ? detail.data.value : null))
watch(() => props.tick, () => props.id && void detail.refresh())

watch(booking, (b) => {
  if (!b) return
  const people = [b.userId, ...b.events.map(e => e.actorUserId).filter((x): x is string => !!x)]
  void directory.ensureUsers(people)
  void directory.ensurePlaces([b.seat.placeId])
  void directory.ensureAreas(b.seat.placeId)
})

const seatInfo = useLoader(
  () => (booking.value ? api.seats.get(booking.value.seat.id) : Promise.resolve(null)),
  { watch: [() => booking.value?.seat.id] },
)
const area = computed(() => {
  const b = booking.value
  const areaId = seatInfo.data.value?.id === b?.seat.id ? seatInfo.data.value?.areaId : null
  if (!b || !areaId) return null
  return directory.areasOf(b.seat.placeId)?.find(a => a.id === areaId)?.name ?? null
})

const alerts = useLoader(
  () => (booking.value ? api.admin.users.notifications(booking.value.userId, { limit: 100 }) : Promise.resolve(null)),
  { watch: [() => booking.value?.userId, () => booking.value?.status] },
)
// Skipped alerts (no longer relevant, or no Telegram linked) were never sent: leave them out.
const notifications = computed(() => (alerts.data.value?.items ?? []).filter(n => n.bookingId === props.id && n.status !== 'SKIPPED'))

const member = computed(() => (booking.value ? directory.user(booking.value.userId) : undefined))
const place = computed(() => (booking.value ? directory.place(booking.value.seat.placeId) : undefined))
const policy = computed(() => (booking.value ? directory.policy(booking.value.seat.placeId) : null))
const knownPolicy = computed(() => (place.value === undefined ? null : policy.value))

const busy = ref<BookingAction | null>(null)

async function act(action: BookingAction) {
  const b = booking.value
  if (!b || busy.value) return
  const name = member.value?.name ?? 'the member'
  const first = firstName(member.value?.name)
  const tz = b.seat.timezone
  const when = `${shortDay(b.startAt, tz)} · ${fmtRange(b.startAt, b.endAt, tz)}`
  const seat = b.seat.label

  let call: (() => Promise<unknown>) | null = null
  let success = ''
  if (action === 'resolve') {
    if (!(await confirm({ title: `Mark ${seat} as free?`, description: `This completes ${name}’s booking (${when}) and releases the seat.`, confirmLabel: 'Seat is free' }))) return
    call = () => api.admin.bookings.updateStatus(b.id, { action: 'RESOLVE_OVERDUE' })
    success = `${seat} is free`
  }
  else if (action === 'checkOut') {
    if (!(await confirm({ title: `Check ${name} out of ${seat}?`, description: `For when ${first} has left without scanning the check-out QR. The booking is completed and the seat released.`, confirmLabel: 'Check out' }))) return
    call = () => api.admin.bookings.checkOut(b.id)
    success = `${name} checked out of ${seat}`
  }
  else if (action === 'checkIn') {
    if (!(await confirm({ title: `Check ${name} in to ${seat}?`, description: `For when ${first} is at the seat but can’t scan the QR. ${first} gets a check-in alert.`, confirmLabel: 'Check in' }))) return
    call = () => api.admin.bookings.checkIn(b.id)
    success = `${name} checked in to ${seat}`
  }
  else {
    const answer = await confirm.withReason({
      title: `Cancel ${seat} for ${name}?`,
      description: `${when}. The seat is released and ${first} gets a cancellation alert.`,
      confirmLabel: 'Cancel booking',
      cancelLabel: 'Keep booking',
      destructive: true,
      reason: { label: 'Reason', placeholder: 'Kept on the booking' },
    })
    if (!answer) return
    call = () => api.admin.bookings.updateStatus(b.id, { action: 'CANCEL', reason: answer.reason || undefined })
    success = `Booking for ${seat} cancelled`
  }

  busy.value = action
  await run(call, { success })
  busy.value = null
  // Refresh whatever happened: on a 409 the booking had already moved on.
  void directory.ensureUsers([b.userId], true)
  await detail.refresh()
  emit('changed')
}
</script>

<template>
  <ConsolePanel
    :open="!!id"
    :link="id ? `/admin/bookings?id=${id}` : undefined"
    title="Booking"
    @close="emit('close')"
  >
    <template #crumb>
      <span>Bookings</span><span aria-hidden="true">/</span><span class="font-mono text-toned">{{ id ? shortId(id) : '' }}</span>
    </template>

    <div class="px-5 pt-5 pb-8">
      <div
        v-if="!booking && detail.pending.value"
        aria-busy="true"
      >
        <span class="sr-only">Loading booking…</span>
        <USkeleton class="h-8 w-48" />
        <USkeleton class="mt-4 h-[118px] w-full rounded-lg" />
        <div class="mt-5 grid gap-3">
          <USkeleton
            v-for="i in 6"
            :key="i"
            class="h-4"
            :class="i % 2 ? 'w-3/4' : 'w-1/2'"
          />
        </div>
      </div>
      <EmptyState
        v-else-if="!booking && detail.status.value === 404"
        compact
        icon="i-lucide-search-x"
        title="This booking doesn’t exist"
        description="The link may be wrong, or the booking id was mistyped."
      />
      <ErrorState
        v-else-if="!booking && detail.error.value"
        compact
        :message="detail.error.value"
        :retrying="detail.pending.value"
        @retry="detail.refresh()"
      />
      <template v-else-if="booking">
        <AdminBookingsPanelSummary
          :booking="booking"
          :policy="policy ?? directory.policy(booking.seat.placeId)"
          :member-name="member?.name ?? null"
          :area="area"
          :now="now"
          :busy="busy"
          @action="act"
          @member-bookings="emit('memberBookings', booking.userId)"
        />
        <AdminBookingsPanelProperties
          class="mt-5"
          :booking="booking"
          :member="member"
          :policy="knownPolicy"
        />
        <section class="mt-5 border-t border-default pt-4">
          <h3 class="mb-3 font-semibold text-highlighted">
            Activity
          </h3>
          <AdminBookingsPanelActivity
            :booking="booking"
            :notifications="notifications"
            :people="directory.user"
          />
          <p
            v-if="alerts.error.value"
            class="mt-1 text-xs text-muted"
          >
            Alerts couldn’t be loaded: {{ alerts.error.value }}
          </p>
        </section>
      </template>
    </div>
  </ConsolePanel>
</template>
