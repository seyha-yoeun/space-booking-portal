<script setup lang="ts">
/**
 * My bookings: Upcoming (reserved, in your seat, check out now) and History
 * (completed, cancelled, missed). Seats booked together are one row.
 * Upcoming is ordered by urgency and split into Now (check out, in your
 * seat, check in) and Later (later today, then by start); History is newest
 * first, as the API returns it.
 *
 * A kept-alive tab: switching away and back keeps the list and the scroll
 * position, and refreshes quietly when the data is older than 30 s. Each
 * list (tab and page) is kept once loaded, so switching Upcoming ↔ History
 * shows the last answer at once, checking it in the background when stale.
 */
import type { BookingPolicy, BookingResponse, PageResponse } from '#shared/types/api'
import { api } from '~/api'
import { groupBookings, policyOf, urgentOrder, type BookingGroup, type UrgentOrder } from '~/components/bookings/-booking'

definePageMeta({ access: 'member', keepalive: true, scrollToTop: false })
useHead({ title: 'My bookings' })
useTabScroll()

type Tab = 'upcoming' | 'history'
const LIMIT = 20

const route = useRoute()
const router = useRouter()

const tab = computed<Tab>({
  get: () => (route.query.tab === 'history' ? 'history' : 'upcoming'),
  set: value => void router.replace({ query: { ...route.query, tab: value === 'upcoming' ? undefined : value, page: undefined } }),
})
const page = computed(() => Math.max(1, Math.floor(Number(route.query.page)) || 1))
function setPage(value: number) {
  void router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
}
const listKey = computed(() => `${tab.value}|${page.value}`)

const tabs = [
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'History', value: 'history' },
]

interface Loaded {
  key: string
  tab: Tab
  page: PageResponse<BookingResponse>
  groups: BookingGroup[]
  policies: Map<string, BookingPolicy>
}

const { data, error, pending, refreshing, refresh } = useLoader<Loaded>(async () => {
  const key = listKey.value
  const current = tab.value
  const query = { page: page.value, limit: LIMIT }
  const result = current === 'history' ? await api.bookings.history(query) : await api.bookings.upcoming(query)
  // Check-in windows depend on each place's grace period; history needs none.
  const policies = new Map<string, BookingPolicy>()
  if (current === 'upcoming') {
    const ids = [...new Set(result.items.map(b => b.seat.placeId))]
    const places = await Promise.all(ids.map(id => api.places.get(id).catch(() => null)))
    ids.forEach((id, i) => policies.set(id, policyOf(places[i])))
  }
  return { key, tab: current, page: result, groups: groupBookings(result.items), policies }
})

// Lists already seen, by tab and page: shown at once when you come back to
// them, and fetched again (quietly) only once they are older than 30 s.
const FRESH_MS = 30_000
const seen = shallowReactive(new Map<string, { list: Loaded, at: number }>())
watch(data, (d) => {
  if (d) seen.set(d.key, { list: d, at: Date.now() })
})
function show() {
  const hit = seen.get(listKey.value)
  if (hit && Date.now() - hit.at < FRESH_MS) return
  void refresh({ silent: !!hit })
}
watch(listKey, show)
// Also runs on the first mount, while the first load is still on its way.
onActivated(() => {
  if (!pending.value && !refreshing.value) show()
})

/** The list for the tab and page on screen; a list never seen shows the skeleton. */
const current = computed(() => (data.value?.key === listKey.value ? data.value : seen.get(listKey.value)?.list ?? null))
const NO_POLICY = policyOf(null)
const policyFor = (placeId: string) => current.value?.policies.get(placeId) ?? NO_POLICY

// The urgency order moves with the clock, but only when a booking changes
// phase: each tick re-ranks and keeps the same order object otherwise, so
// the list does not re-render. Rows run their own clocks for their status line.
const clock = useNow(15_000)
const order = useStableComputed<UrgentOrder>(() => {
  const c = current.value
  if (!c || c.tab !== 'upcoming') return { now: [], later: [] }
  return urgentOrder(c.groups, policyFor, clock.value.getTime())
})

interface Section { id: 'now' | 'later' | 'all', title: string | null, groups: BookingGroup[] }
const sections = computed<Section[]>(() => {
  const c = current.value
  if (!c) return []
  if (c.tab === 'history') return c.groups.length ? [{ id: 'all', title: null, groups: c.groups }] : []
  const byKey = new Map(c.groups.map(g => [g.key, g]))
  const pick = (keys: string[]) => keys.map(k => byKey.get(k)!).filter(Boolean)
  const now = pick(order.value.now)
  const later = pick(order.value.later)
  // The split only helps when something is happening now.
  if (!now.length) return later.length ? [{ id: 'all', title: null, groups: later }] : []
  return [
    { id: 'now', title: 'Now', groups: now },
    ...(later.length ? [{ id: 'later' as const, title: 'Later', groups: later }] : []),
  ]
})
</script>

<template>
  <div>
    <PageHeader title="My bookings">
      <template #title>
        My bookings<UIcon
          v-if="refreshing"
          name="i-lucide-loader-circle"
          class="ml-3 size-4 align-middle text-muted motion-safe:animate-spin md:size-5"
          aria-hidden="true"
        />
      </template>
    </PageHeader>

    <UTabs
      v-model="tab"
      :items="tabs"
      :content="false"
      variant="link"
      color="neutral"
      class="mt-5 md:mt-8"
      :ui="{ list: 'border-b border-default p-0 gap-6', trigger: 'px-0 py-2.5 text-[0.9375rem]', indicator: 'bottom-0 h-0.5 bg-inverted' }"
    />

    <section
      :aria-label="tab === 'history' ? 'Booking history' : 'Upcoming bookings'"
      :aria-busy="pending || refreshing"
    >
      <ErrorState
        v-if="error && !current"
        :message="error"
        :retrying="pending"
        @retry="refresh"
      />
      <BookingsRowSkeleton
        v-else-if="!current"
        :rows="tab === 'history' ? 6 : 3"
      />
      <template v-else-if="sections.length">
        <section
          v-for="s in sections"
          :key="s.id"
          :aria-labelledby="s.title ? `bookings-${s.id}` : undefined"
        >
          <h2
            v-if="s.title"
            :id="`bookings-${s.id}`"
            class="border-b border-default pt-6 pb-2 text-caption font-medium text-muted md:pt-8"
          >
            {{ s.title }}
          </h2>
          <TransitionGroup
            tag="ul"
            move-class="transition-transform duration-200 ease-out motion-reduce:transition-none"
          >
            <li
              v-for="g in s.groups"
              :key="g.key"
            >
              <BookingsRow
                :group="g"
                :policy="policyFor(g.primary.seat.placeId)"
              />
            </li>
          </TransitionGroup>
        </section>
        <ListPager
          class="mt-4"
          size="lg"
          :page="current.page.page"
          :limit="current.page.limit"
          :total="current.page.total"
          @update:page="setPage"
        />
      </template>
      <EmptyState
        v-else-if="tab === 'upcoming'"
        icon="i-lucide-ticket"
        title="No upcoming bookings"
        description="Find a seat and it will show up here with its check-in pass."
      >
        <UButton
          size="lg"
          to="/"
          trailing-icon="i-lucide-arrow-right"
        >
          Find a seat
        </UButton>
      </EmptyState>
      <p
        v-else
        class="py-16 text-center text-body text-muted"
      >
        Bookings you finish, cancel or miss will be listed here.
      </p>
    </section>
  </div>
</template>
