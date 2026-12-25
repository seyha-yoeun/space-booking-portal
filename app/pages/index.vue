<script setup lang="ts">
/**
 * Member home: find a place to book. Search and type live in the URL
 * (?q=&type=&page=). Places open now come first, then by their next opening,
 * then the rest; opening hours are only in each place's detail, so the list
 * loads with the details (cached for a few minutes) and sorts once.
 *
 * A kept-alive tab: switching away and back keeps the list and the scroll
 * position, and refreshes quietly when the data is older than 30 s.
 */
import { watchDebounced } from '@vueuse/core'
import type { BookingPolicy, PlaceDetailResponse, PlaceType } from '#shared/types/api'
import { api } from '~/api'
import { mostUrgent, policyOf } from '~/components/bookings/-booking'
import { PLACE_TYPE_PLURAL, placeOrderKey } from '~/components/find/-format'

definePageMeta({ access: 'member', keepalive: true, scrollToTop: false })
useHead({ title: 'Find a seat' })
useTabScroll()

const LIMIT = 20
const DETAIL_FRESH_MS = 5 * MINUTE
const route = useRoute()
const router = useRouter()

const PLACE_TYPES = Object.keys(PLACE_TYPE_PLURAL) as PlaceType[]
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v)

const q = computed(() => String(first(route.query.q) ?? '').trim().slice(0, 100))
const type = computed<PlaceType | undefined>(() => {
  const v = String(first(route.query.type) ?? '').toUpperCase()
  return PLACE_TYPES.includes(v as PlaceType) ? (v as PlaceType) : undefined
})
const page = computed(() => Math.max(1, Number.parseInt(String(first(route.query.page) ?? '1'), 10) || 1))

function setQuery(patch: Record<string, string | number | undefined>) {
  const next: Record<string, string> = {}
  for (const [k, v] of Object.entries({ ...route.query, ...patch })) {
    const value = first(v)
    if (value !== undefined && value !== null && value !== '') next[k] = String(value)
  }
  void router.replace({ query: next })
}

// Search box: typed text goes to the URL after a pause; back/forward updates the box.
const search = ref(q.value)
watch(q, (v) => {
  if (v !== search.value.trim()) search.value = v
})
watchDebounced(search, (v) => {
  const next = v.trim().slice(0, 100)
  if (next !== q.value) setQuery({ q: next || undefined, page: undefined })
}, { debounce: 300 })

const filterType = computed({
  get: () => type.value,
  set: (v: PlaceType | undefined) => setQuery({ type: v, page: undefined }),
})

// Place details (hours, policy), shared by the list and the next-booking row.
// A failed detail is not cached: the row shows no hours and the next load asks again.
const detailCache = new Map<string, { at: number, detail: PlaceDetailResponse }>()
async function detailOf(id: string): Promise<PlaceDetailResponse | null> {
  const hit = detailCache.get(id)
  if (hit && Date.now() - hit.at < DETAIL_FRESH_MS) return hit.detail
  try {
    const detail = await api.places.get(id)
    detailCache.set(id, { at: Date.now(), detail })
    return detail
  }
  catch {
    return null
  }
}

const places = useLoader(async () => {
  const result = await api.places.list({ search: q.value || undefined, type: type.value, page: page.value, limit: LIMIT })
  const details = await Promise.all(result.items.map(p => detailOf(p.id)))
  return { result, details: new Map(result.items.map((p, i) => [p.id, details[i] ?? null])) }
}, { watch: [q, type, page], revalidateOnActivate: true })

// The order depends on the time, but only changes when a place opens or
// closes: the minute tick re-sorts ids and keeps the same array otherwise,
// so neither the list nor its rows re-render.
const clock = useNow(60_000)
const order = useStableComputed(() => {
  const d = places.data.value
  if (!d) return []
  const t = clock.value.getTime()
  return d.result.items
    .map(p => ({ id: p.id, name: p.name, ...placeOrderKey(d.details.get(p.id), t) }))
    .sort((a, b) => a.group - b.group || a.at - b.at || a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
    .map(x => x.id)
}, sameItems)
const rows = computed(() => {
  const d = places.data.value
  if (!d) return []
  const byId = new Map(d.result.items.map(p => [p.id, p]))
  return order.value.map(id => ({ place: byId.get(id)!, detail: d.details.get(id) ?? null }))
})

// Your next booking: the most urgent one (check out → in your seat → check in → soonest).
const upcoming = useLoader(async () => {
  const result = await api.bookings.upcoming({ limit: 20 })
  const ids = [...new Set(result.items.map(b => b.seat.placeId))]
  const details = await Promise.all(ids.map(detailOf))
  return { items: result.items, policies: new Map(ids.map((id, i) => [id, policyOf(details[i])])) }
}, { revalidateOnActivate: true })
const nextBooking = useStableComputed(() => {
  const d = upcoming.data.value
  if (!d) return null
  const policyFor = (placeId: string): BookingPolicy => d.policies.get(placeId) ?? policyOf(null)
  const b = mostUrgent(d.items, policyFor, clock.value.getTime())
  return b ? { booking: b, policy: policyFor(b.seat.placeId) } : null
}, (a, b) => a?.booking === b?.booking && a?.policy === b?.policy)

const refreshing = computed(() => places.refreshing.value || upcoming.refreshing.value)

const filtered = computed(() => !!q.value || !!type.value)
function clearFilters() {
  search.value = ''
  setQuery({ q: undefined, type: undefined, page: undefined })
}
</script>

<template>
  <div>
    <PageHeader title="Find a seat">
      <template #title>
        Find a seat<UIcon
          v-if="refreshing"
          name="i-lucide-loader-circle"
          class="ml-3 size-4 align-middle text-muted motion-safe:animate-spin md:size-5"
          aria-hidden="true"
        />
      </template>
      <template #meta>
        <span>Libraries, cafés and coworking places you can book</span>
      </template>
    </PageHeader>

    <div
      v-if="nextBooking"
      class="mt-5 border-y border-default md:mt-7"
    >
      <FindUpcomingRow
        :booking="nextBooking.booking"
        :policy="nextBooking.policy"
      />
    </div>

    <div class="mt-6 flex flex-col gap-3 md:mt-8 md:flex-row md:items-center md:gap-5">
      <UInput
        v-model="search"
        size="lg"
        icon="i-lucide-search"
        placeholder="Search by name"
        aria-label="Search places by name"
        :maxlength="100"
        class="w-full md:w-80"
        :ui="{ trailing: 'pe-1' }"
      >
        <template
          v-if="search"
          #trailing
        >
          <UButton
            color="neutral"
            variant="ghost"
            size="md"
            icon="i-lucide-x"
            square
            aria-label="Clear search"
            @click="search = ''"
          />
        </template>
      </UInput>
      <FindTypeFilter v-model="filterType" />
    </div>

    <section
      class="mt-6 md:mt-8"
      aria-label="Places"
      :aria-busy="places.pending.value || places.refreshing.value"
    >
      <div
        v-if="places.pending.value && !places.data.value"
        class="border-t border-default"
      >
        <LoadingRows :rows="5" />
      </div>
      <div
        v-else-if="places.error.value"
        class="border-y border-default"
      >
        <ErrorState
          :message="places.error.value"
          :retrying="places.pending.value"
          @retry="places.refresh"
        />
      </div>
      <template v-else-if="places.data.value">
        <div
          v-if="!rows.length"
          class="border-y border-default"
        >
          <EmptyState
            v-if="filtered"
            icon="i-lucide-search-x"
            :title="q ? `No places match “${q}”` : 'No places of this type'"
            description="Try another name, or show every place."
          >
            <UButton
              size="lg"
              color="neutral"
              variant="outline"
              @click="clearFilters"
            >
              Show all places
            </UButton>
          </EmptyState>
          <EmptyState
            v-else
            icon="i-lucide-map-pin"
            title="No places to book yet"
            description="Places appear here as soon as staff open them for booking."
          />
        </div>
        <template v-else>
          <ul
            class="border-t border-default transition-opacity duration-150"
            :class="places.pending.value ? 'opacity-60' : ''"
          >
            <FindPlaceRow
              v-for="r in rows"
              :key="r.place.id"
              :place="r.place"
              :detail="r.detail"
            />
          </ul>
          <ListPager
            class="mt-4"
            size="lg"
            :page="places.data.value.result.page"
            :limit="places.data.value.result.limit"
            :total="places.data.value.result.total"
            @update:page="setQuery({ page: $event > 1 ? $event : undefined })"
          />
        </template>
      </template>
    </section>
  </div>
</template>
