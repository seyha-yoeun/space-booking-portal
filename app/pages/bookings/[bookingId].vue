<script setup lang="ts">
/**
 * The pass (board 4): one booking, or the seats booked together with it.
 * Shows where and when, the live state with the one-time check-in or
 * check-out QR, and Extend · Change · Cancel as the rules allow. The
 * attendance status is polled (every 10 s while a code is shown, else 30 s)
 * so the screen moves on by itself when the desk scans the code.
 *
 * Rendering is scoped: the countdown clock lives in <BookingsPassState>; this
 * page reads the time only through `phase`, `rules` and `codeSoon`, which
 * keep their value between ticks, so it re-renders when the state changes.
 * A poll updates the live status alone; a mutation puts the bookings it
 * returns on screen at once, then the page revalidates quietly.
 */
import { useIntervalFn } from '@vueuse/core'
import type {
  ActivityItem, BookingResponse, BookingScope, BookingStatus, CheckInStatusResponse, PlaceDetailResponse,
  QrCodesResponse, QrMode, QrPurpose,
} from '#shared/types/api'
import { api } from '~/api'
import {
  checkInWindow, mergeActivity, passRules, phaseOf, policyOf, togetherWith, type CheckInWindow, type Phase,
} from '~/components/bookings/-booking'

definePageMeta({ access: 'member' })

const route = useRoute()
const id = computed(() => String(route.params.bookingId))
const now = useNow(5_000)
const toast = useToast()
const confirm = useConfirm()
const { busy, run } = useAction()

interface Pass {
  booking: BookingResponse
  group: BookingResponse[]
  place: PlaceDetailResponse | null
  area: string | null
  status: CheckInStatusResponse | null
  activity: ActivityItem[]
}

// The booking decides the page (404 → not found). The rest only adds detail,
// so a failure there falls back: no address, the default policy, no history.
const { data, error, status: loadStatus, pending, refresh, revalidate, mutate } = useLoader<Pass>(async () => {
  const booking = await api.bookings.get(id.value)
  const [place, group, status, seat, activity] = await Promise.all([
    api.places.get(booking.seat.placeId).catch(() => null),
    api.bookings.groupOf(booking).catch(() => [booking]),
    api.bookings.checkInStatus(booking.id).catch(() => null),
    api.seats.get(booking.seat.id).catch(() => null),
    api.me.activity({ limit: 100 }).then(p => p.items).catch(() => [] as ActivityItem[]),
  ])
  const areas = seat?.areaId && place ? await api.places.areas(place.id, { limit: 100 }).catch(() => null) : null
  const area = areas?.items.find(a => a.id === seat?.areaId)?.name ?? null
  return { booking, group, place, area, status, activity }
}, { watch: [id] })

const notFound = computed(() => loadStatus.value === 404 || loadStatus.value === 400)

// ── Live state ────────────────────────────────────────────────────────────
const live = shallowRef<CheckInStatusResponse | null>(null)
watch(data, d => (live.value = d?.status ?? null))

const booking = computed(() => data.value?.booking ?? null)
const place = computed(() => data.value?.place ?? null)
const policy = computed(() => policyOf(place.value))
const tz = computed(() => booking.value?.seat.timezone ?? 'UTC')
const status = computed<BookingStatus | null>(() => live.value?.status ?? booking.value?.status ?? null)

const window = computed<CheckInWindow | null>(() => {
  if (!booking.value) return null
  if (live.value) return { opensAt: Date.parse(live.value.checkInOpensAt), closesAt: Date.parse(live.value.checkInClosesAt) }
  return checkInWindow(booking.value, policy.value)
})
const phase = computed<Phase | null>(() =>
  booking.value && window.value && status.value ? phaseOf(status.value, booking.value.endAt, window.value, now.value.getTime()) : null)
const finished = computed(() => phase.value === 'completed' || phase.value === 'cancelled' || phase.value === 'expired')

/** The check-in code shows within the hour before check-in opens: until then, a quiet placeholder. */
const codeSoon = computed(() => phase.value === 'upcoming' && !!window.value && window.value.opensAt - now.value.getTime() < HOUR)

const together = computed(() => (booking.value ? togetherWith(booking.value, data.value?.group ?? []) : []))
const others = computed(() => (data.value?.group ?? []).filter(b => !together.value.some(t => t.id === b.id)))
const labels = computed(() => together.value.map(b => b.seat.label))
const multi = computed(() => labels.value.length > 1)

useHead({ title: computed(() => (booking.value ? `${labels.value.join(', ')} · ${booking.value.seat.placeName}` : 'Booking')) })

// ── QR ────────────────────────────────────────────────────────────────────
// Issuing a code revokes the previous one, so a code is issued only when the
// purpose, mode or booking changes, or when the member asks for a new one.
const qrPurpose = computed<QrPurpose | null>(() => {
  if (phase.value === 'checkin') return 'CHECK_IN'
  if (phase.value === 'in' || phase.value === 'ended' || phase.value === 'overdue') return 'CHECK_OUT'
  return null
})
const qrMode = ref<QrMode>('GROUP')
const qr = shallowRef<QrCodesResponse | null>(null)
const qrError = ref<string | null>(null)
const qrLoading = ref(false)
const qrNonce = ref(0)
let qrSeq = 0

async function issueQr() {
  const purpose = qrPurpose.value
  const b = booking.value
  if (!purpose || !b) return
  const seq = ++qrSeq
  qrLoading.value = true
  qrError.value = null
  try {
    const result = await api.bookings.qrCode(b.id, purpose, qrMode.value)
    if (seq === qrSeq) qr.value = result
  }
  catch (e) {
    if (seq === qrSeq) {
      qr.value = null
      qrError.value = errorMessage(e)
    }
  }
  finally {
    if (seq === qrSeq) qrLoading.value = false
  }
}

watch(() => `${booking.value?.id}|${qrPurpose.value}|${qrMode.value}|${qrNonce.value}`, () => {
  if (qrPurpose.value) return void issueQr()
  qrSeq++
  qr.value = null
  qrError.value = null
  qrLoading.value = false
}, { immediate: true })

const qrCodes = computed(() => (qr.value && qr.value.purpose === qrPurpose.value ? qr.value.codes : null))

// ── Polling ───────────────────────────────────────────────────────────────
const ANNOUNCE: Partial<Record<BookingStatus, { title: string, description: string, color: 'success' | 'warning' | 'error' | 'neutral' }>> = {
  CHECKED_IN: { title: 'You’re checked in', description: 'Enjoy your seat. Check out at the desk when you leave.', color: 'success' },
  COMPLETED: { title: 'Checked out', description: 'Thanks for letting the seat go.', color: 'success' },
  CHECKOUT_OVERDUE: { title: 'Check out now', description: 'Your booking has ended.', color: 'error' },
  EXPIRED: { title: 'Check-in closed', description: 'No one checked in in time, so the seat was released.', color: 'warning' },
  CANCELLED: { title: 'Booking cancelled', description: 'The seat was released.', color: 'neutral' },
}

async function poll() {
  const b = booking.value
  if (!b || pending.value) return
  try {
    const next = await api.bookings.checkInStatus(b.id)
    if (booking.value?.id !== b.id) return
    live.value = next
    if (next.status !== b.status) {
      const note = ANNOUNCE[next.status]
      if (note) toast.add({ ...note, icon: 'i-lucide-info' })
      // The new status is on screen already (live); fetch the rest (history, group) quietly.
      await revalidate(true)
    }
  }
  catch {
    // A missed poll is retried on the next tick; the screen keeps the last known state.
  }
}

const { pause, resume } = useIntervalFn(poll, computed(() => (qrPurpose.value ? 10_000 : 30_000)), { immediate: false })
watch([booking, finished], () => (booking.value && !finished.value ? resume() : pause()), { immediate: true })

// ── Actions ───────────────────────────────────────────────────────────────
const rules = useStableComputed(() => (booking.value && status.value ? passRules(booking.value, status.value, place.value, now.value) : null))
const showActions = computed(() => phase.value === 'upcoming' || phase.value === 'checkin' || phase.value === 'in')
const extendOpen = ref(false)
const changeOpen = ref(false)

/** Show the bookings a mutation returned right away (same ids, new state), before the quiet refetch. */
function applyBookings(updated: BookingResponse[]) {
  const byId = new Map(updated.map(b => [b.id, b]))
  mutate((d) => {
    const pass = d!
    const booking = byId.get(pass.booking.id) ?? pass.booking
    return {
      ...pass,
      booking,
      group: pass.group.map(b => byId.get(b.id) ?? b),
      // The polled status describes the old state; drop it so the booking's own status shows.
      status: byId.has(pass.booking.id) ? null : pass.status,
    }
  })
}

function joinLabels(list: string[]) {
  return list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0] ?? ''
}

async function onExtend(value: { endAt: string, scope: BookingScope }) {
  const b = booking.value
  if (!b) return
  const done = await run(() => api.bookings.extend(b.id, value.endAt, value.scope), {
    success: `Extended to ${fmtTime(value.endAt, tz.value)}`,
    error: 'Couldn’t extend',
  })
  if (done) {
    extendOpen.value = false
    applyBookings(done.bookings)
  }
  await revalidate(true)
}

async function onChange(value: { startAt: string, endAt: string, scope: BookingScope }) {
  const b = booking.value
  if (!b) return
  const done = await run(() => api.bookings.modify(b.id, { startAt: value.startAt, endAt: value.endAt }, value.scope), {
    success: 'Booking changed',
    description: `${fmtDate(value.startAt, tz.value)} · ${fmtRange(value.startAt, value.endAt, tz.value)}`,
    error: 'Couldn’t change the booking',
  })
  if (done) {
    changeOpen.value = false
    applyBookings(done.bookings)
    qrNonce.value++
  }
  await revalidate(true)
}

async function onCancel(scope: BookingScope) {
  const b = booking.value
  if (!b) return
  const seats = scope === 'group' ? labels.value : [b.seat.label]
  const answer = await confirm.withReason({
    title: `Cancel ${joinLabels(seats)}?`,
    description: `${fmtDate(b.startAt, tz.value)} · ${fmtRange(b.startAt, b.endAt, tz.value)} at ${b.seat.placeName}. `
      + `${seats.length > 1 ? 'The seats are' : 'The seat is'} released for others to book; this can’t be undone.`,
    confirmLabel: 'Cancel booking',
    cancelLabel: 'Keep it',
    destructive: true,
    reason: { label: 'Reason', placeholder: 'Let the place know why' },
  })
  if (!answer) return
  const done = await run(() => api.bookings.cancel(b.id, answer.reason || undefined, scope), {
    success: seats.length > 1 ? 'Seats cancelled' : 'Booking cancelled',
    error: 'Couldn’t cancel',
  })
  if (done) applyBookings(done.bookings)
  await revalidate(true)
}

// ── History ───────────────────────────────────────────────────────────────
const history = computed(() => {
  const ids = new Set(together.value.map(b => b.id))
  return mergeActivity((data.value?.activity ?? []).filter(a => ids.has(a.bookingId)))
})
const cancelledBy = computed(() =>
  data.value?.activity.find(a => a.bookingId === booking.value?.id && a.type === 'CANCELLED')?.actor ?? null)
</script>

<template>
  <div class="mx-auto w-full max-w-[560px]">
    <NuxtLink
      to="/bookings"
      class="-ml-1 inline-flex h-11 items-center gap-0.5 rounded-md px-1 text-[0.9375rem] text-toned hover:text-default md:h-8 md:text-sm"
    >
      <UIcon
        name="i-lucide-chevron-left"
        class="size-5 md:size-4"
      />
      Bookings
    </NuxtLink>

    <EmptyState
      v-if="notFound"
      icon="i-lucide-ticket-x"
      title="This booking isn’t yours or no longer exists"
      description="Check the link, or find it in your bookings."
    >
      <UButton
        size="lg"
        color="neutral"
        variant="outline"
        to="/bookings"
      >
        Go to my bookings
      </UButton>
    </EmptyState>

    <ErrorState
      v-else-if="error && !data"
      :message="error"
      :retrying="pending"
      @retry="refresh"
    />

    <BookingsPassSkeleton
      v-else-if="!data || !booking || !phase || !window"
      class="mt-2"
    />

    <template v-else>
      <BookingsPassHead
        class="mt-2 md:mt-3"
        :bookings="together"
        :place="place"
        :area="data.area"
      />

      <div class="mt-4">
        <InlineAlert
          v-if="phase === 'overdue'"
          tone="overdue"
          title="Check out now"
        >
          Your booking ended at {{ fmtTime(booking.endAt, tz) }}. Show the code below at the front desk so the seat can be used.
        </InlineAlert>
        <div
          v-else-if="finished"
          class="flex flex-col gap-4"
        >
          <BookingsPassSummary
            :booking="booking"
            :policy="policy"
            :cancelled-by="cancelledBy"
          />
          <div v-if="place">
            <UButton
              color="neutral"
              variant="outline"
              size="lg"
              :to="`/places/${place.id}`"
              trailing-icon="i-lucide-arrow-right"
            >
              Book at {{ place.name }}
            </UButton>
          </div>
        </div>
        <BookingsPassState
          v-else
          :phase="phase"
          :booking="booking"
          :window="window"
          :policy="policy"
          :checked-in-at="live?.checkedInAt ?? booking.checkedInAt"
        />
      </div>

      <div
        v-if="codeSoon"
        class="mx-auto mt-4 flex size-[214px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-accented p-6 text-center"
      >
        <UIcon
          name="i-lucide-qr-code"
          class="size-7 text-muted"
        />
        <p class="text-[0.8125rem] leading-[19px] text-muted">
          Your check-in code appears here at <span class="font-mono text-toned">{{ fmtTime(new Date(window.opensAt), tz) }}</span>
        </p>
      </div>

      <BookingsQrPanel
        v-else-if="qrPurpose"
        v-model:mode="qrMode"
        :purpose="qrPurpose"
        :codes="qrCodes"
        :loading="qrLoading"
        :error="qrError"
        :timezone="tz"
        :closes-at="window.closesAt"
        :multi="multi"
        @renew="issueQr"
      />

      <BookingsPassActions
        v-if="showActions && rules"
        class="mt-5"
        :extend="rules.extend"
        :change="rules.change"
        :cancel="rules.cancel"
        :note="rules.note"
        :label="booking.seat.label"
        :labels="labels"
        @extend="extendOpen = true"
        @change="changeOpen = true"
        @cancel="onCancel"
      />

      <BookingsPassDetails
        class="mt-10 border-t border-default pt-6"
        :booking="booking"
        :policy="policy"
        :window="window"
        :others="others"
        :history="history"
      />

      <BookingsExtendDialog
        v-if="rules?.extend"
        v-model:open="extendOpen"
        :booking="booking"
        :options="rules.extendOptions"
        :policy="policy"
        :label="booking.seat.label"
        :labels="labels"
        :busy="busy"
        @submit="onExtend"
      />
      <BookingsChangeDialog
        v-if="place && rules?.change"
        v-model:open="changeOpen"
        :booking="booking"
        :place="place"
        :label="booking.seat.label"
        :labels="labels"
        :busy="busy"
        @submit="onChange"
      />
    </template>
  </div>
</template>
