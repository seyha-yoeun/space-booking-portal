<script setup lang="ts">
/**
 * Staff overview: what needs doing now. Counts per state for today, the first
 * overdue and late bookings, people (GET /admin/users/stats) and seats free at
 * each place. /admin/dashboard is not built in the API, so everything comes
 * from the list endpoints (totals with limit=1). Refreshes every 30 s.
 */
import { useIntervalFn } from '@vueuse/core'
import type { AdminBookingsQuery } from '#shared/types/api'
import { api } from '~/api'
import { fetchGroup, useBookingDirectory } from '~/components/admin/bookings/data'
import { GROUPS, dayLabel, dayRange, todayKey } from '~/components/admin/bookings/model'
import type { NowCell } from '~/components/admin/overview/NowRow.vue'
import type { PlaceNow } from '~/components/admin/overview/Places.vue'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Overview' })

const ATTENTION_ROWS = 6
const session = useSession()
const directory = useBookingDirectory()
const consoleCounts = useConsoleCounts()
const now = useNow(30_000)
const md = useMediaQuery('(min-width: 768px)')
const xl = useMediaQuery('(min-width: 1280px)')
const xxl = useMediaQuery('(min-width: 1440px)')
/** Two-line rows on phones, and where the side column leaves the list too narrow (1280–1439 px). */
const compactRows = computed(() => !md.value || (xl.value && !xxl.value))

const iso = (t: number) => new Date(t).toISOString()
const total = async (q: AdminBookingsQuery) => (await api.admin.bookings.list({ ...q, limit: 1 })).total

// Now: today's counts per state.
const counts = useLoader(async () => {
  const t = Date.now()
  const nowIso = iso(t)
  const nowPlus = iso(t + 1)
  const today = dayRange(todayKey())
  const [overdue, late, checkedIn, pendingLater, runningLate, noShows] = await Promise.all([
    total({ status: 'CHECKOUT_OVERDUE' }),
    total({ status: 'PENDING', to: nowPlus }),
    total({ status: 'CHECKED_IN' }),
    total({ status: 'PENDING', from: nowIso, to: today.to }),
    total({ status: 'PENDING', from: nowIso, to: nowPlus }),
    total({ status: 'EXPIRED', ...today }),
  ])
  consoleCounts.value = { ...consoleCounts.value, overdue }
  return { overdue, late, checkedIn, reservedLater: Math.max(0, pendingLater - runningLate), noShows }
})

const cells = computed<NowCell[]>(() => {
  const c = counts.data.value
  return [
    { key: 'overdue', label: 'Checkout overdue', hint: 'Seats still blocked', value: c?.overdue ?? null, to: '/admin/bookings?view=attention&status=CHECKOUT_OVERDUE', tone: 'overdue', mark: 'dot', urgent: true },
    { key: 'late', label: 'Not checked in yet', hint: 'Started, no check-in', value: c?.late ?? null, to: '/admin/bookings?view=attention&status=PENDING', tone: 'missed', mark: 'ring', urgent: true },
    { key: 'in', label: 'Checked in', hint: 'In their seats now', value: c?.checkedIn ?? null, to: '/admin/bookings?status=CHECKED_IN', tone: 'active', mark: 'dot' },
    { key: 'later', label: 'Reserved later today', hint: 'Still to arrive', value: c?.reservedLater ?? null, to: '/admin/bookings?status=PENDING', tone: 'reserved', mark: 'ring' },
    { key: 'noshow', label: 'No-shows today', hint: 'Seats released', value: c?.noShows ?? null, to: '/admin/bookings?status=EXPIRED', tone: 'missed', mark: 'dot' },
  ]
})

// Needs attention: first overdue, then late.
const attention = useLoader(async () => {
  const nowPlus = iso(Date.now() + 1)
  const [overdue, late] = await Promise.all([
    api.admin.bookings.list({ status: 'CHECKOUT_OVERDUE', sortBy: 'startAt', order: 'ASC', limit: ATTENTION_ROWS }),
    api.admin.bookings.list({ status: 'PENDING', to: nowPlus, sortBy: 'startAt', order: 'ASC', limit: ATTENTION_ROWS }),
  ])
  const rows = [...overdue.items, ...late.items].slice(0, ATTENTION_ROWS)
  void directory.ensureFor(rows)
  return { rows, total: overdue.total + late.total }
})

// Arriving next: reserved bookings that have not started yet.
const reservedDef = GROUPS.find(g => g.key === 'reserved')!
const arriving = useLoader(async () => {
  const page = await fetchGroup(reservedDef, { now: new Date(), base: {} }, 1, ATTENTION_ROWS)
  void directory.ensureFor(page.items)
  return { rows: page.items, total: page.total }
})

const stats = useLoader(() => api.admin.users.stats())

// Places: free seats for the next 15 minutes, one cheap call per place.
const places = useLoader(async (): Promise<PlaceNow[]> => {
  const list = await api.places.list({ limit: 100 })
  const start = Date.now()
  const window = { startAt: iso(start), endAt: iso(start + 15 * MINUTE) }
  return Promise.all(list.items.map(async (place) => {
    const [free, seats] = await Promise.all([
      api.seats.available({ placeId: place.id, ...window, limit: 1 }),
      api.places.seats(place.id, { status: 'ACTIVE', limit: 1 }),
    ])
    return { place, free: free.placeOpen ? free.total : null, seats: seats.total }
  }))
})

useIntervalFn(() => {
  void counts.refresh()
  void attention.refresh()
  void arriving.refresh()
  void stats.refresh()
  void places.refresh()
}, 30_000)
</script>

<template>
  <div class="flex h-full min-h-0 flex-col">
    <ConsoleHeader title="Overview">
      <span class="truncate text-muted">{{ dayLabel(todayKey(now)) }}</span>
    </ConsoleHeader>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <AdminOverviewNowRow
        :cells="cells"
        :error="counts.error.value"
        @retry="counts.refresh()"
      />

      <div class="grid xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <AdminOverviewBookingRows
            heading-id="attention-heading"
            title="Needs attention"
            view-to="/admin/bookings?view=attention"
            :empty="{ title: 'Nothing needs attention', description: 'No overdue checkouts and no one late to check in.', icon: 'i-lucide-circle-check' }"
            :bookings="attention.data.value?.rows ?? null"
            :total="attention.data.value?.total ?? null"
            :now="now"
            :pending="attention.pending.value"
            :error="attention.error.value"
            :compact="compactRows"
            @retry="attention.refresh()"
          />
          <AdminOverviewBookingRows
            class="mt-4 border-t border-default"
            heading-id="arriving-heading"
            title="Arriving next"
            view-to="/admin/bookings?view=upcoming"
            :empty="{ title: 'No one is due', description: 'No reserved bookings from now on.', icon: 'i-lucide-calendar' }"
            :bookings="arriving.data.value?.rows ?? null"
            :total="arriving.data.value?.total ?? null"
            :now="now"
            :pending="arriving.pending.value"
            :error="arriving.error.value"
            :compact="compactRows"
            @retry="arriving.refresh()"
          />
        </div>
        <aside class="border-t border-default xl:border-t-0 xl:border-l">
          <AdminOverviewPeople
            :stats="stats.data.value"
            :pending="stats.pending.value"
            :error="stats.error.value"
            :is-super-admin="session.isSuperAdmin.value"
            @retry="stats.refresh()"
          />
          <AdminOverviewPlaces
            class="border-t border-default"
            :places="places.data.value"
            :pending="places.pending.value"
            :error="places.error.value"
            @retry="places.refresh()"
          />
        </aside>
      </div>
    </div>
  </div>
</template>
