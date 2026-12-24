<script setup lang="ts">
/**
 * Member home: find a place to book. Search and type live in the URL
 * (?q=&type=&page=). Opening hours are only in each place's detail, so the
 * rows render first and fill in their hours as the details arrive.
 */
import { watchDebounced } from '@vueuse/core'
import type { PlaceDetailResponse, PlaceType } from '#shared/types/api'
import { api } from '~/api'
import { PLACE_TYPE_PLURAL } from '~/components/find/-format'

definePageMeta({ access: 'member' })
useHead({ title: 'Find a seat' })

const LIMIT = 20
const route = useRoute()
const router = useRouter()
const now = useNow(60_000)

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

const places = useLoader(
  () => api.places.list({ search: q.value || undefined, type: type.value, page: page.value, limit: LIMIT }),
  { watch: [q, type, page] },
)

// Details (hours) per place: undefined while loading, null when it failed.
const details = ref<Record<string, PlaceDetailResponse | null>>({})
watch(() => places.data.value?.items, (items) => {
  for (const p of items ?? []) {
    if (p.id in details.value) continue
    api.places.get(p.id).then(
      (d) => { details.value = { ...details.value, [p.id]: d } },
      () => { details.value = { ...details.value, [p.id]: null } },
    )
  }
})

const upcoming = useLoader(() => api.bookings.upcoming({ limit: 1 }))
const next = computed(() => upcoming.data.value?.items[0] ?? null)

const filtered = computed(() => !!q.value || !!type.value)
function clearFilters() {
  search.value = ''
  setQuery({ q: undefined, type: undefined, page: undefined })
}
</script>

<template>
  <div>
    <PageHeader title="Find a seat">
      <template #meta>
        <span>Libraries, cafés and coworking places you can book</span>
      </template>
    </PageHeader>

    <div
      v-if="next"
      class="mt-5 border-y border-default md:mt-7"
    >
      <FindUpcomingRow
        :booking="next"
        :now="now"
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
          v-if="!places.data.value.items.length"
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
            :aria-busy="places.pending.value"
          >
            <FindPlaceRow
              v-for="p in places.data.value.items"
              :key="p.id"
              :place="p"
              :detail="details[p.id]"
              :now="now"
            />
          </ul>
          <ListPager
            class="mt-4"
            size="lg"
            :page="places.data.value.page"
            :limit="places.data.value.limit"
            :total="places.data.value.total"
            @update:page="setQuery({ page: $event > 1 ? $event : undefined })"
          />
        </template>
      </template>
    </section>
  </div>
</template>
