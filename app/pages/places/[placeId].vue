<script setup lang="ts">
/**
 * Choose a seat (boards 2 and 3): the time bar, the seat plan for that window,
 * the place's facts, and the dock that reserves the selection.
 * The time lives in the URL (?date=YYYY-MM-DD&start=HH:mm&for=<minutes>).
 *
 * Rendering is scoped: the minute clock reaches this template only through
 * `choice` and `nextOpen`, which keep their value until a start time actually
 * passes; the open state, facts and dock run their own clocks; seats take
 * primitive props and read their tooltip lines from the SEAT_DETAILS store.
 */
import type { PageResponse } from '#shared/types/api'
import { MAX_SEATS_PER_BOOKING } from '#shared/domain'
import { api } from '~/api'
import { resolveChoice, type TimeSummary } from '~/components/find/-choice'
import { dayWords, durationWords, listLabels, policyOf } from '~/components/find/-format'
import { buildPlan, featureFilters, naturalCompare } from '~/components/find/-plan'
import { SEAT_DETAILS, useSeatDetails } from '~/components/find/-use-seat-details'

definePageMeta({ access: 'member' })

const route = useRoute()
const router = useRouter()
const toast = useToast()
const now = useNow(60_000)

const placeId = computed(() => String(route.params.placeId))

/** Every page of a list endpoint (100 per request, the API's maximum). */
async function all<P extends PageResponse<unknown>>(load: (page: number) => Promise<P>): Promise<{ first: P, items: P['items'] }> {
  const first = await load(1)
  const items = [...first.items]
  for (let page = 2; items.length < first.total && page <= Math.ceil(first.total / 100); page++) {
    items.push(...(await load(page)).items)
  }
  return { first, items }
}

// ── Data ───────────────────────────────────────────────────────────────────
const place = useLoader(() => api.places.get(placeId.value), { watch: [placeId] })
const layout = useLoader(async () => {
  const [areas, seats] = await Promise.all([
    all(page => api.places.areas(placeId.value, { page, limit: 100 })),
    all(page => api.places.seats(placeId.value, { page, limit: 100 })),
  ])
  return { areas: areas.items, seats: seats.items }
}, { watch: [placeId] })
/** Bookings here that count toward maxActivePerUser (reserved or checked in). */
const active = useLoader(async () => {
  const [reserved, seated] = await Promise.all([
    api.bookings.upcoming({ placeId: placeId.value, status: 'PENDING', limit: 1 }),
    api.bookings.upcoming({ placeId: placeId.value, status: 'CHECKED_IN', limit: 1 }),
  ])
  return reserved.total + seated.total
}, { watch: [placeId] })
const libraryLink = useLoader(async () => {
  if (place.data.value?.type !== 'LIBRARY') return null
  return api.libraryLink.get().catch(() => null)
}, { watch: [() => place.data.value?.id] })

useHead({ title: () => place.data.value?.name ?? 'Choose a seat' })

// ── Time choice (URL) ──────────────────────────────────────────────────────
const first = (v: unknown) => String((Array.isArray(v) ? v[0] : v) ?? '') || null
const want = computed(() => ({
  date: first(route.query.date),
  start: first(route.query.start),
  minutes: Number.parseInt(first(route.query.for) ?? '', 10) || null,
}))
const choice = useStableComputed(() => (place.data.value ? resolveChoice(place.data.value, want.value, now.value.getTime()) : null))
const todayKey = computed(() => (place.data.value ? localDateKey(now.value, place.data.value.timezone) : ''))

function choose(patch: Partial<{ date: string, start: string, minutes: number }>) {
  if (!place.data.value || !choice.value) return
  const next = resolveChoice(place.data.value, {
    date: patch.date ?? choice.value.date,
    start: patch.start ?? choice.value.start?.value ?? null,
    minutes: patch.minutes ?? choice.value.duration ?? null,
  }, now.value.getTime())
  void router.replace({
    query: { ...route.query, date: next.date, start: next.start?.value, for: next.duration === undefined ? undefined : String(next.duration) },
  })
}
const date = computed({ get: () => choice.value?.date ?? '', set: v => choose({ date: v }) })
const start = computed({ get: () => choice.value?.start?.value, set: v => v && choose({ start: v }) })
const minutes = computed({ get: () => choice.value?.duration, set: v => v && choose({ minutes: v }) })

const startAt = computed(() => choice.value?.startAt ?? null)
const endAt = computed(() => choice.value?.endAt ?? null)

const availability = useLoader(async () => {
  if (!startAt.value || !endAt.value) return null
  const window = { placeId: placeId.value, startAt: startAt.value, endAt: endAt.value }
  const { first: page1, items } = await all(page => api.seats.available({ ...window, page, limit: 100 }))
  return { window, placeOpen: page1.placeOpen, ids: new Set(items.map(s => s.id)) }
}, { watch: [placeId, startAt, endAt] })

// ── Plan ───────────────────────────────────────────────────────────────────
const plan = computed(() => {
  const l = layout.data.value
  if (!l) return []
  return buildPlan(l.areas, l.seats, availability.data.value?.ids ?? new Set())
})
const totalSeats = computed(() => layout.data.value?.seats.length ?? 0)
const features = computed(() => featureFilters(plan.value))
const filters = ref<string[]>([])
const seatById = computed(() => new Map(plan.value.flatMap(a => a.seats).map(s => [s.id, s])))

const closedForWindow = computed(() => !!choice.value?.closed || availability.data.value?.placeOpen === false)
const windowLoading = computed(() => availability.pending.value || !availability.data.value
  || availability.data.value.window.startAt !== startAt.value || availability.data.value.window.endAt !== endAt.value)

const summary = computed<TimeSummary>(() => ({
  dateLong: choice.value ? dayWords(choice.value.date).long : '',
  free: closedForWindow.value ? 0 : windowLoading.value || !layout.data.value ? null : availability.data.value!.ids.size,
  total: totalSeats.value,
  closed: closedForWindow.value,
}))

// ── Selection and the booking limit ────────────────────────────────────────
const policy = computed(() => (place.data.value ? policyOf(place.data.value) : null))
const activeHere = computed(() => active.data.value ?? 0)
const limit = computed(() => {
  if (!policy.value) return 0
  return Math.max(0, Math.min(policy.value.maxActivePerUser - activeHere.value, MAX_SEATS_PER_BOOKING))
})
const selected = ref<string[]>([])
const selectedLabels = computed(() => selected.value.map(id => seatById.value.get(id)?.label ?? '').filter(Boolean).sort(naturalCompare))
const locked = computed(() => limit.value === 0 || (limit.value > 1 && selected.value.length >= limit.value))
const notice = ref<string | null>(null)

function toggle(id: string) {
  notice.value = null
  if (selected.value.includes(id)) selected.value = selected.value.filter(x => x !== id)
  else if (limit.value === 1) selected.value = [id]
  else if (selected.value.length < limit.value) selected.value = [...selected.value, id]
}

watch(placeId, () => {
  selected.value = []
  filters.value = []
  notice.value = null
})
watch(limit, (n) => {
  if (selected.value.length > n) selected.value = selected.value.slice(0, n)
})

// A new answer for the window: drop chosen seats that are no longer free, and say so.
let afterConflict = false
watch(() => availability.data.value, (a) => {
  if (!a) return
  const lost = selected.value.filter(id => !a.ids.has(id))
  const conflict = afterConflict
  afterConflict = false
  if (!lost.length) return
  const labels = lost.map(id => seatById.value.get(id)?.label ?? '').filter(Boolean).sort(naturalCompare)
  selected.value = selected.value.filter(id => a.ids.has(id))
  const kept = selectedLabels.value
  const plural = labels.length > 1
  notice.value = conflict
    ? `${listLabels(labels)} ${plural ? 'were' : 'was'} just booked by someone else, so ${plural ? 'they were' : 'it was'} removed.${kept.length ? ` ${listLabels(kept)} ${kept.length > 1 ? 'are' : 'is'} still yours to reserve.` : ''}`
    : `${listLabels(labels)} ${plural ? 'aren’t' : 'isn’t'} free at this time, so ${plural ? 'they were' : 'it was'} removed from your choice.`
}, { flush: 'sync' })
watch(closedForWindow, (closed) => {
  if (closed) selected.value = []
})

// ── Tooltips ───────────────────────────────────────────────────────────────
const seatDetails = useSeatDetails({
  place: place.data,
  date: computed(() => choice.value?.date ?? null),
  startAt,
  endAt,
  now,
})
provide(SEAT_DETAILS, seatDetails)

// ── Header ─────────────────────────────────────────────────────────────────
const facts = useTemplateRef<HTMLElement>('facts')
function showFacts() {
  facts.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const heading = computed(() => {
  const n = limit.value
  if (n === 0) {
    const a = activeHere.value
    return { title: `You already have ${a} active ${a === 1 ? 'booking' : 'bookings'} here`, hint: 'That’s the limit at this place' }
  }
  if (n === 1) return { title: 'Choose a seat', hint: 'Your booking limit at this place' }
  const capped = n === MAX_SEATS_PER_BOOKING && policy.value && policy.value.maxActivePerUser - activeHere.value > n
  return { title: `Choose up to ${n} seats`, hint: capped ? 'The most in one booking' : 'Your booking limit at this place' }
})
const limitText = computed(() => (limit.value === 0 ? 'Limit reached' : limit.value === 1 ? '1 seat' : `Up to ${limit.value} seats`))

/** Where the closed state points: the next day with bookable times. */
const nextOpen = useStableComputed(() => {
  const c = choice.value
  const p = place.data.value
  if (!c || !p) return null
  const day = c.days.find(d => d.open && d.key > c.date) ?? (c.days.find(d => d.open && d.key !== c.date) || null)
  if (!day) return null
  const starts = resolveChoice(p, { date: day.key, start: null, minutes: null }, now.value.getTime())
  return { key: day.key, text: `${day.key === todayKey.value ? 'Today' : dayWords(day.key).short} at ${starts.start?.label ?? ''}` }
})
const closedTitle = computed(() => {
  const c = choice.value
  if (!c) return ''
  const day = c.days.find(d => d.key === c.date)
  if (c.closed && day && !day.open && day.reason && day.reason !== 'Full day passed') {
    return `Closed on ${dayWords(c.date).short}`
  }
  if (c.closed) return c.date === todayKey.value ? 'No more bookable times today' : `Nothing bookable on ${dayWords(c.date).short}`
  return 'Not open for booking at this time'
})
const closedReason = computed(() => {
  const c = choice.value
  const day = c?.days.find(d => d.key === c.date)
  return day && !day.open && day.reason && !['Closed', 'Full day passed'].includes(day.reason) ? day.reason : null
})

// ── Reserve ────────────────────────────────────────────────────────────────
const reserving = ref(false)
/** One Idempotency-Key per attempt: the same seats and time reuse it on retry. */
let attempt: { signature: string, key: string } | null = null

async function reserve() {
  const p = place.data.value
  if (!p || !startAt.value || !endAt.value || !selected.value.length || reserving.value) return
  const dto = { seatIds: [...selected.value], startAt: startAt.value, endAt: endAt.value }
  const signature = JSON.stringify([[...dto.seatIds].sort(), dto.startAt, dto.endAt])
  if (attempt?.signature !== signature) attempt = { signature, key: crypto.randomUUID() }
  const labels = selectedLabels.value
  reserving.value = true
  try {
    const result = await api.bookings.create(dto, { idempotencyKey: attempt.key })
    attempt = null
    toast.add({
      title: `Reserved ${listLabels(labels)}`,
      description: `${dayWords(choice.value!.date).short} · ${fmtRange(dto.startAt, dto.endAt, p.timezone)}`,
      color: 'success',
      icon: 'i-lucide-circle-check',
    })
    const firstBooking = result.bookings[0]
    await navigateTo(firstBooking ? `/bookings/${firstBooking.id}` : '/bookings')
  }
  catch (e) {
    const message = errorMessage(e)
    const status = isApiError(e) ? e.statusCode : 0
    toast.add({ title: 'Couldn’t reserve', description: message, color: 'error', icon: 'i-lucide-circle-alert' })
    if (status === 409) {
      // Someone booked first, or the limit changed: show the plan as it is now.
      afterConflict = true
      notice.value = message
      seatDetails.reset()
      await Promise.all([availability.refresh(), active.refresh()])
      afterConflict = false
    }
  }
  finally {
    reserving.value = false
  }
}
</script>

<template>
  <div :class="selected.length ? 'pb-16 md:pb-10' : ''">
    <FindPlaceSkeleton v-if="place.pending.value && !place.data.value" />

    <EmptyState
      v-else-if="place.status.value === 404"
      icon="i-lucide-map-pin-off"
      title="This place isn’t open for booking"
      description="It may have closed or been removed. Choose another place."
      class="mt-10"
    >
      <UButton
        size="lg"
        to="/"
      >
        Find a seat
      </UButton>
    </EmptyState>

    <ErrorState
      v-else-if="place.error.value"
      class="mt-10"
      :message="place.error.value"
      :retrying="place.pending.value"
      @retry="place.refresh"
    />

    <template v-else-if="place.data.value && choice">
      <PageHeader
        :crumbs="[{ label: 'Places', to: '/' }, { label: place.data.value.name }]"
        :title="place.data.value.name"
      >
        <template #meta>
          <span class="inline-flex items-center gap-x-2.5 max-md:basis-full md:order-last">
            <span
              class="hidden text-dimmed md:inline"
              aria-hidden="true"
            >·</span>
            <FindOpenNow
              :place="place.data.value"
              variant="header"
            />
          </span>
          <span class="hidden md:inline">{{ PLACE_TYPE[place.data.value.type].label }}</span>
          <span
            class="hidden text-dimmed md:inline"
            aria-hidden="true"
          >·</span>
          <span class="min-w-0 truncate max-md:basis-full">{{ place.data.value.address }}</span>
        </template>
        <template
          v-if="libraryLink.data.value"
          #aside
        >
          Your library card is linked<br><b class="font-medium text-highlighted">
            Member {{ libraryLink.data.value.memberId }}<template v-if="libraryLink.data.value.eligible === true"> · in good standing</template><template v-else-if="libraryLink.data.value.eligible === false"> · not able to book right now</template>
          </b>
        </template>
        <template #actions>
          <UButton
            color="neutral"
            variant="ghost"
            icon="i-lucide-info"
            square
            size="lg"
            aria-label="Opening hours and check-in rules"
            @click="showFacts"
          />
        </template>
      </PageHeader>

      <FindTimeBar
        v-model:date="date"
        v-model:start="start"
        v-model:duration="minutes"
        class="mt-8 hidden lg:flex"
        :days="choice.days"
        :today-key="todayKey"
        :starts="choice.starts"
        :durations="choice.durations"
        :summary="summary"
      />
      <FindTimeSheet
        v-model:date="date"
        v-model:start="start"
        v-model:duration="minutes"
        class="mt-[18px] md:mt-8 lg:hidden"
        :days="choice.days"
        :today-key="todayKey"
        :starts="choice.starts"
        :durations="choice.durations"
        :summary="summary"
        :limit-text="limitText"
      />

      <section
        class="mt-[18px] md:mt-9"
        aria-label="Seat plan"
      >
        <SectionHeading
          :title="heading.title"
          :hint="heading.hint"
          class="hidden md:flex"
        >
          <FindPlanLegend
            v-if="!closedForWindow"
            v-model="filters"
            :features="features"
          />
        </SectionHeading>

        <div
          v-if="!closedForWindow && features.length"
          class="mb-3 md:hidden"
        >
          <FindPlanLegend
            v-model="filters"
            :features="features"
          />
        </div>

        <InlineAlert
          v-if="limit === 0 && !active.pending.value"
          tone="ended"
          icon="i-lucide-info"
          :title="heading.title"
          class="mb-4 md:hidden"
        >
          That’s the limit at this place.
          <template #actions>
            <UButton
              to="/bookings"
              size="md"
              color="neutral"
              variant="outline"
            >
              My bookings
            </UButton>
          </template>
        </InlineAlert>
        <p
          v-if="limit === 0 && !active.pending.value"
          class="mt-2 hidden text-[0.8125rem] text-muted md:block"
        >
          Seats unlock when one of them ends or is cancelled.
          <NuxtLink
            to="/bookings"
            class="font-medium text-highlighted underline-offset-2 hover:underline"
          >See my bookings</NuxtLink>
        </p>

        <p
          v-if="notice"
          role="status"
          class="mb-3 flex items-start gap-2 text-[0.8125rem] text-toned md:mt-3 md:mb-0"
        >
          <UIcon
            name="i-lucide-info"
            class="mt-0.5 size-4 flex-none text-muted"
          />
          {{ notice }}
        </p>

        <div class="md:mt-4">
          <div
            v-if="closedForWindow"
            class="-mx-5 border-t border-default md:mx-0 md:rounded-lg md:border md:border-accented"
          >
            <EmptyState
              icon="i-lucide-moon"
              :title="closedTitle"
              :description="[closedReason, nextOpen ? `Next open: ${nextOpen.text}.` : 'No bookable times in the next days.'].filter(Boolean).join('. ')"
            >
              <UButton
                v-if="nextOpen"
                size="lg"
                color="neutral"
                variant="outline"
                @click="date = nextOpen.key"
              >
                Show {{ nextOpen.key === todayKey ? 'today' : dayWords(nextOpen.key).short }}
              </UButton>
            </EmptyState>
          </div>
          <div
            v-else-if="layout.error.value || availability.error.value"
            class="-mx-5 border-t border-default md:mx-0 md:rounded-lg md:border md:border-accented"
          >
            <ErrorState
              :message="layout.error.value ?? availability.error.value"
              :retrying="layout.pending.value || availability.pending.value"
              @retry="layout.error.value ? layout.refresh() : availability.refresh()"
            />
          </div>
          <div
            v-else-if="!layout.data.value || !availability.data.value"
            class="-mx-5 md:mx-0 md:grid md:grid-cols-3 md:rounded-lg md:border md:border-accented"
          >
            <div
              v-for="i in 3"
              :key="i"
              class="border-t border-default px-5 pt-4 pb-5 md:border-t-0 md:px-6 md:pt-5 md:pb-6 md:not-first:border-l"
            >
              <USkeleton class="h-4 w-36" />
              <USkeleton class="mt-2 h-3 w-48" />
              <LoadingRows
                variant="tiles"
                :rows="6"
                class="mt-4"
              />
            </div>
          </div>
          <div
            v-else-if="!plan.length"
            class="-mx-5 border-t border-default md:mx-0 md:rounded-lg md:border md:border-accented"
          >
            <EmptyState
              icon="i-lucide-armchair"
              title="No seats here yet"
              description="This place hasn’t added its seats. Try another place."
            >
              <UButton
                size="lg"
                color="neutral"
                variant="outline"
                to="/"
              >
                All places
              </UButton>
            </EmptyState>
          </div>
          <FindSeatPlan
            v-else
            :areas="plan"
            :selected="selected"
            :locked="locked"
            :filters="filters"
            :busy="windowLoading"
            @toggle="toggle"
          />
        </div>
      </section>

      <div
        ref="facts"
        class="mt-6 scroll-mt-6 md:mt-7"
      >
        <FindPlaceFacts
          :place="place.data.value"
          class="max-md:-mx-5 max-md:px-5"
        />
      </div>

      <FindReserveDock
        v-if="startAt && endAt && policy && !closedForWindow"
        :labels="selectedLabels"
        :start-at="startAt"
        :end-at="endAt"
        :timezone="place.data.value.timezone"
        :day="dayWords(choice.date).short"
        :length="durationWords(choice.duration ?? 0)"
        :checkin-grace-minutes="policy.checkinGraceMinutes"
        :modify-cutoff-minutes="policy.modifyCutoffMinutes"
        :busy="reserving"
        @reserve="reserve"
      />
    </template>
  </div>
</template>
