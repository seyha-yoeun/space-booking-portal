<script setup lang="ts">
/**
 * Staff bookings console (board 5). Views and filters live in the URL
 * (`view`, `date`, `place`, `status`, `member`, `seat`, `id`, and `page` on
 * All); each status group loads on its own (GET /admin/bookings?status=…), the
 * open booking shows in the side panel. Refreshes every 30 s and after every
 * action, keeping selection and scroll. j/k or arrows move, Enter opens, Escape closes.
 */
import { useIntervalFn } from '@vueuse/core'
import type { AdminBookingsQuery, BookingResponse, BookingStatus } from '#shared/types/api'
import { BOOKING_STATUSES } from '#shared/domain'
import { api } from '~/api'
import type { ConsoleView } from '~/components/console/ConsoleViewTabs.vue'
import { fetchCounts, fetchGroup, useBookingDirectory } from '~/components/admin/bookings/data'
import type { ViewCounts } from '~/components/admin/bookings/data'
import type { GroupState } from '~/components/admin/bookings/Group.vue'
import {
  BOOKINGS_VIEWS, GROUPS, VIEW_GROUPS, VIEW_LABEL, dayLabel, dayRange, isDateKey, todayKey,
} from '~/components/admin/bookings/model'
import type { BookingFilters, BookingsView, GroupDef, GroupKey } from '~/components/admin/bookings/model'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Bookings' })

const GROUP_LIMIT = 25
const ALL_LIMIT = 50
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const route = useRoute()
const router = useRouter()
const directory = useBookingDirectory()
const consoleCounts = useConsoleCounts()
const now = useNow(30_000)
const wide = useMediaQuery('(min-width: 768px)')
const xl = useMediaQuery('(min-width: 1280px)')
const xxl = useMediaQuery('(min-width: 1440px)')

// ── URL state ────────────────────────────────────────────────────────────
function param(key: string): string | undefined {
  const v = route.query[key]
  return typeof v === 'string' && v ? v : undefined
}
const uuidParam = (key: string) => {
  const v = param(key)
  return v && UUID.test(v) ? v : undefined
}

const view = computed<BookingsView>(() => {
  const v = param('view')
  return BOOKINGS_VIEWS.includes(v as BookingsView) ? (v as BookingsView) : 'today'
})
const filters = computed<BookingFilters>(() => {
  const date = param('date')
  const status = param('status')
  return {
    date: isDateKey(date) ? date : undefined,
    place: uuidParam('place'),
    status: BOOKING_STATUSES.includes(status as BookingStatus) ? (status as BookingStatus) : undefined,
    member: uuidParam('member'),
    seat: uuidParam('place') ? uuidParam('seat') : undefined,
  }
})
const selectedId = computed(() => uuidParam('id') ?? null)
/** Two-line rows on phones, and beside the panel when the list gets narrow (1280–1439 px). */
const compact = computed(() => !wide.value || (!!selectedId.value && xl.value && !xxl.value))
const allPage = computed(() => Math.max(1, Number.parseInt(param('page') ?? '1', 10) || 1))

/** The Today view always looks at a day; the others only when a date is chosen. */
const day = computed(() => filters.value.date ?? (view.value === 'today' ? todayKey(now.value) : undefined))
const base = computed<AdminBookingsQuery>(() => ({ placeId: filters.value.place, userId: filters.value.member, seatId: filters.value.seat }))
const hasFilters = computed(() => Boolean(filters.value.place || filters.value.status || filters.value.member || filters.value.date))

function setQuery(patch: Record<string, string | undefined>, replace = false) {
  const query: Record<string, string> = {}
  for (const [k, v] of Object.entries({ ...route.query, ...patch })) {
    if (typeof v === 'string' && v) query[k] = v
  }
  return replace ? router.replace({ query }) : router.push({ query })
}

function setView(v: BookingsView) {
  void setQuery({ view: v === 'today' ? undefined : v, page: undefined, date: v === 'today' ? undefined : filters.value.date })
}
function updateFilters(patch: Partial<BookingFilters>) {
  const q: Record<string, string | undefined> = { page: undefined }
  for (const [k, v] of Object.entries(patch)) q[k] = v ?? undefined
  if ('date' in patch && view.value === 'today' && patch.date === todayKey()) q.date = undefined
  void setQuery(q)
}
function clearFilters() {
  void setQuery({ date: undefined, place: undefined, status: undefined, member: undefined, seat: undefined, page: undefined })
}
function select(id: string | null) {
  void setQuery({ id: id ?? undefined }, true)
}

// ── Groups ───────────────────────────────────────────────────────────────
const emptyState = (limit: number): GroupState => ({ items: [], total: null, page: 1, limit, pending: false, error: null })
const groups = reactive(Object.fromEntries(GROUPS.map(g => [g.key, emptyState(GROUP_LIMIT)])) as Record<GroupKey, GroupState>)
const open = reactive(Object.fromEntries(GROUPS.map(g => [g.key, g.open])) as Record<GroupKey, boolean>)
const all = reactive<GroupState>(emptyState(ALL_LIMIT))

const visibleGroups = computed<GroupDef[]>(() => {
  if (view.value === 'all') return []
  const keys = VIEW_GROUPS[view.value]
  return GROUPS.filter(g => keys.includes(g.key) && (!filters.value.status || g.status === filters.value.status))
})

const seqs: Partial<Record<GroupKey | 'all', number>> = {}

async function track(key: GroupKey | 'all', state: GroupState, load: () => Promise<{ items: BookingResponse[], total: number }>, quiet: boolean) {
  const id = (seqs[key] = (seqs[key] ?? 0) + 1)
  if (!quiet) {
    state.items = []
    state.total = null
  }
  state.pending = true
  state.error = null
  try {
    const res = await load()
    if (id !== seqs[key]) return
    state.items = res.items
    state.total = res.total
    void directory.ensureFor(res.items)
  }
  catch (e) {
    if (id === seqs[key]) state.error = errorMessage(e)
  }
  finally {
    if (id === seqs[key]) state.pending = false
  }
}

function context() {
  return { now: new Date(), range: day.value ? dayRange(day.value) : undefined, base: base.value }
}

function loadGroup(def: GroupDef, quiet = false) {
  const state = groups[def.key]
  return track(def.key, state, () => fetchGroup(def, context(), state.page, state.limit), quiet)
}

function loadAll(quiet = false) {
  const range = day.value ? dayRange(day.value) : undefined
  return track('all', all, () => api.admin.bookings.list({
    ...base.value, status: filters.value.status, ...range, sortBy: 'createdAt', order: 'DESC', page: allPage.value, limit: ALL_LIMIT,
  }), quiet)
}

function loadList(quiet = false) {
  if (view.value === 'all') return loadAll(quiet)
  return Promise.all(visibleGroups.value.map(g => loadGroup(g, quiet)))
}

function setGroupPage(def: GroupDef, page: number) {
  groups[def.key].page = page
  void loadGroup(def)
}

// ── Counts (tabs, sidebar badge) ─────────────────────────────────────────
const counts = ref<ViewCounts | null>(null)
let countSeq = 0
async function loadCounts() {
  const id = ++countSeq
  try {
    const res = await fetchCounts(base.value, new Date(), dayRange(todayKey()))
    if (id !== countSeq) return
    counts.value = res
    consoleCounts.value = { ...consoleCounts.value, overdue: res.overdue }
  }
  catch {
    // Tab counts are secondary: the groups show their own errors.
  }
}

const tabs = computed<ConsoleView<BookingsView>[]>(() => BOOKINGS_VIEWS.map(v => ({
  value: v,
  label: VIEW_LABEL[v],
  count: counts.value ? counts.value[v] : null,
  alert: v === 'attention',
})))

const listKey = computed(() => JSON.stringify([view.value, filters.value, day.value, allPage.value]))
watch(listKey, (next, prev) => {
  if (prev) {
    const [pv, pf, pd] = JSON.parse(prev) as [string, unknown, unknown]
    const [nv, nf, nd] = JSON.parse(next) as [string, unknown, unknown]
    // Group pages start over when what is being looked at changes.
    if (pv !== nv || JSON.stringify(pf) !== JSON.stringify(nf) || pd !== nd) for (const g of GROUPS) groups[g.key].page = 1
  }
  void loadList()
}, { immediate: true })
watch(() => JSON.stringify(base.value), () => void loadCounts(), { immediate: true })

const tick = ref(0)
async function refresh() {
  tick.value++
  await Promise.all([loadList(true), loadCounts()])
}
useIntervalFn(() => void refresh(), 30_000)

// ── Summary and empty states ────────────────────────────────────────────
const shownTotal = computed<number | null>(() => {
  if (view.value === 'all') return all.total
  const totals = visibleGroups.value.map(g => groups[g.key].total)
  return totals.some(t => t === null) ? null : totals.reduce<number>((s, t) => s + (t ?? 0), 0)
})
const summary = computed(() => {
  const lead = view.value === 'all' ? 'Newest first' : 'Grouped by status'
  const n = shownTotal.value
  return n === null ? lead : `${lead} · ${n.toLocaleString('en-GB')} booking${n === 1 ? '' : 's'}`
})
const loadFailed = computed(() => (view.value === 'all' ? !!all.error : visibleGroups.value.some(g => groups[g.key].error)))
const nothing = computed(() => shownTotal.value === 0 && !loadFailed.value)
const empty = computed(() => {
  if (view.value !== 'all' && !visibleGroups.value.length) {
    return { title: `${VIEW_LABEL[view.value]} has no ${filters.value.status ? BOOKING_STATUS[filters.value.status].staff.toLowerCase() : ''} bookings`, description: 'This view only shows some states. Clear the status filter or pick another view.', icon: 'i-lucide-filter-x' }
  }
  if (filters.value.place || filters.value.status || filters.value.member) {
    return { title: 'No bookings match these filters', description: 'Try another place, member or status, or clear the filters.', icon: 'i-lucide-filter-x' }
  }
  if (view.value === 'attention') return { title: 'Nothing needs attention', description: 'No overdue checkouts and no one late to check in.', icon: 'i-lucide-circle-check' }
  if (view.value === 'upcoming') return { title: 'No upcoming bookings', description: day.value ? `Nothing reserved for ${dayLabel(day.value)}.` : 'Nothing is reserved from now on.', icon: 'i-lucide-calendar' }
  return { title: day.value ? `No bookings on ${dayLabel(day.value)}` : 'No bookings yet', description: 'Bookings appear here as members reserve seats.', icon: 'i-lucide-calendar' }
})

// ── Keyboard ─────────────────────────────────────────────────────────────
const cursor = ref<string | null>(null)
const rowIds = computed(() => (view.value === 'all'
  ? all.items.map(b => b.id)
  : visibleGroups.value.filter(g => open[g.key]).flatMap(g => groups[g.key].items.map(b => b.id))))

function busyElsewhere(): boolean {
  const el = document.activeElement
  return !!el?.closest('[role="menu"], [role="listbox"], [role="dialog"], [data-reka-popper-content-wrapper]')
}

function move(delta: number) {
  if (busyElsewhere()) return
  const ids = rowIds.value
  if (!ids.length) return
  const current = selectedId.value ?? cursor.value
  const idx = current ? ids.indexOf(current) : -1
  const next = ids[idx < 0 ? (delta > 0 ? 0 : ids.length - 1) : Math.min(ids.length - 1, Math.max(0, idx + delta))]!
  cursor.value = next
  if (selectedId.value) select(next)
  void nextTick(() => {
    const row = document.querySelector<HTMLElement>(`[data-booking-id="${next}"]`)
    row?.focus({ preventScroll: true })
    row?.scrollIntoView({ block: 'nearest' })
  })
}

defineShortcuts({
  j: () => move(1),
  k: () => move(-1),
  arrowdown: () => move(1),
  arrowup: () => move(-1),
  enter: () => {
    // A focused row opens itself (ConsoleRow); this covers the cursor after j/k.
    if (busyElsewhere() || document.activeElement?.closest('[data-booking-id], button, a')) return
    if (cursor.value) select(cursor.value)
  },
})

function onSelect(id: string) {
  cursor.value = id
  select(id)
}

const filterBar = useTemplateRef<{ add: (key: 'date' | 'place' | 'status' | 'member') => void }>('filterBar')
const filterMenu = computed(() => [
  { label: 'Date', icon: 'i-lucide-calendar', onSelect: () => filterBar.value?.add('date') },
  { label: 'Place', icon: 'i-lucide-map-pin', onSelect: () => filterBar.value?.add('place') },
  { label: 'Status', icon: 'i-lucide-circle-dashed', onSelect: () => filterBar.value?.add('status') },
  { label: 'Member', icon: 'i-lucide-user', onSelect: () => filterBar.value?.add('member') },
])
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Bookings">
        <ConsoleViewTabs
          :model-value="view"
          :items="tabs"
          @update:model-value="setView"
        />
        <template #actions>
          <UDropdownMenu
            :items="filterMenu"
            :content="{ align: 'end', onCloseAutoFocus: (e: Event) => e.preventDefault() }"
          >
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-list-filter"
              :aria-label="wide ? undefined : 'Filter'"
              :square="!wide"
            >
              <span class="hidden md:inline">Filter</span>
            </UButton>
          </UDropdownMenu>
          <UButton
            v-if="hasFilters"
            color="neutral"
            variant="ghost"
            size="sm"
            class="hidden sm:inline-flex"
            @click="clearFilters"
          >
            Clear
          </UButton>
        </template>
      </ConsoleHeader>

      <AdminBookingsFilterBar
        ref="filterBar"
        :filters="{ ...filters, date: day }"
        :date-clearable="view !== 'today'"
        :summary="wide ? summary : undefined"
        @update="updateFilters"
      />

      <div class="min-h-0 flex-1 overflow-y-auto">
        <EmptyState
          v-if="nothing || (view !== 'all' && !visibleGroups.length)"
          compact
          :icon="empty.icon"
          :title="empty.title"
          :description="empty.description"
        >
          <UButton
            v-if="hasFilters"
            color="neutral"
            variant="outline"
            size="sm"
            @click="clearFilters"
          >
            Clear filters
          </UButton>
        </EmptyState>

        <template v-else-if="view === 'all'">
          <LoadingRows
            v-if="all.pending && all.total === null"
            variant="console"
            :rows="10"
          />
          <ErrorState
            v-else-if="all.error && !all.items.length"
            compact
            :message="all.error"
            :retrying="all.pending"
            @retry="loadAll()"
          />
          <template v-else>
            <AdminBookingsRow
              v-for="b in all.items"
              :key="b.id"
              :booking="b"
              :now="now"
              :selected="selectedId === b.id"
              :compact="compact"
              :show-day="!day"
              @select="onSelect(b.id)"
            />
            <ListPager
              class="px-4 py-2"
              :page="allPage"
              :limit="all.limit"
              :total="all.total ?? 0"
              @update:page="setQuery({ page: $event > 1 ? String($event) : undefined })"
            />
          </template>
        </template>

        <template v-else>
          <AdminBookingsGroup
            v-for="g in visibleGroups"
            :key="g.key"
            v-model:open="open[g.key]"
            :def="g"
            :state="groups[g.key]"
            :now="now"
            :selected-id="selectedId"
            :compact="compact"
            :show-day="!day"
            @select="onSelect"
            @update:page="setGroupPage(g, $event)"
            @retry="loadGroup(g)"
          />
        </template>
      </div>
    </section>

    <AdminBookingsPanel
      :id="selectedId"
      :tick="tick"
      @close="select(null)"
      @changed="refresh"
      @member-bookings="updateFilters({ member: $event })"
    />
  </div>
</template>
