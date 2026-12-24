<script setup lang="ts">
/**
 * My bookings: Upcoming (reserved, in your seat, check out now) and History
 * (completed, cancelled, missed). Seats booked together are one row; rows
 * that need the member now (check in, check out) come first.
 */
import type { BookingPolicy, BookingResponse, PageResponse } from '#shared/types/api'
import { api } from '~/api'
import { ACTION_PHASES, checkInWindow, groupBookings, phaseOf, policyOf } from '~/components/bookings/-booking'

definePageMeta({ access: 'member' })
useHead({ title: 'My bookings' })

type Tab = 'upcoming' | 'history'
const LIMIT = 20

const route = useRoute()
const router = useRouter()
const now = useNow(15_000)

const tab = computed<Tab>({
  get: () => (route.query.tab === 'history' ? 'history' : 'upcoming'),
  set: value => void router.replace({ query: { ...route.query, tab: value === 'upcoming' ? undefined : value, page: undefined } }),
})
const page = computed(() => Math.max(1, Math.floor(Number(route.query.page)) || 1))
function setPage(value: number) {
  void router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
}

const tabs = [
  { label: 'Upcoming', value: 'upcoming' },
  { label: 'History', value: 'history' },
]

interface Loaded { tab: Tab, page: PageResponse<BookingResponse>, policies: Map<string, BookingPolicy> }

const { data, error, pending, refresh } = useLoader<Loaded>(async () => {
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
  return { tab: current, page: result, policies }
}, { watch: [tab, page] })

/** Data for the tab on screen; a tab switch shows the skeleton, not the other list. */
const current = computed(() => (data.value?.tab === tab.value ? data.value : null))
const policyFor = (placeId: string) => current.value?.policies.get(placeId) ?? policyOf(null)

const groups = computed(() => {
  if (!current.value) return []
  const list = groupBookings(current.value.page.items)
  if (tab.value === 'history') return list
  const t = now.value.getTime()
  const urgent = (g: (typeof list)[number]) => {
    const b = g.primary
    return ACTION_PHASES.includes(phaseOf(b.status, b.endAt, checkInWindow(b, policyFor(b.seat.placeId)), t))
  }
  return [...list.filter(urgent), ...list.filter(g => !urgent(g))]
})
</script>

<template>
  <div>
    <PageHeader title="My bookings" />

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
      :aria-busy="pending"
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
      <template v-else-if="groups.length">
        <ul>
          <li
            v-for="g in groups"
            :key="g.key"
          >
            <BookingsRow
              :group="g"
              :policy="policyFor(g.primary.seat.placeId)"
              :now="now"
            />
          </li>
        </ul>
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
