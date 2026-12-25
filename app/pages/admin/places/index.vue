<script setup lang="ts">
/**
 * Places & seats: every active place, by type, searchable by name. GET /places
 * is the public list (active places only), so inactive places are reached by link.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import { watchDebounced } from '@vueuse/core'
import type { PlaceDetailResponse, PlaceQuery, PlaceType } from '#shared/types/api'
import { api } from '~/api'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Places & seats' })

type TypeView = 'all' | PlaceType
type SortView = 'name' | 'newest'
const TYPES: PlaceType[] = ['LIBRARY', 'CAFE', 'COWORKING', 'OTHER']
const LIMIT = 25

const route = useRoute()
const router = useRouter()

function setQuery(patch: Record<string, string | undefined>) {
  const query = Object.fromEntries(Object.entries({ ...route.query, ...patch }).filter(([, v]) => v !== undefined))
  router.replace({ query })
}

const queryText = (key: string) => (typeof route.query[key] === 'string' ? route.query[key] : '')

const view = computed<TypeView>({
  get: () => (TYPES as string[]).includes(queryText('type')) ? queryText('type') as PlaceType : 'all',
  set: v => setQuery({ type: v === 'all' ? undefined : v, page: undefined }),
})
const sort = computed<SortView>(() => (queryText('sort') === 'newest' ? 'newest' : 'name'))
const page = computed(() => Math.max(1, Number.parseInt(queryText('page'), 10) || 1))
const term = computed(() => queryText('q').trim().slice(0, 100))

const search = ref(term.value)
watchDebounced(search, v => setQuery({ q: v.trim() || undefined, page: undefined }), { debounce: 250 })
watch(term, (v) => {
  if (v !== search.value.trim()) search.value = v
})

const { data, error, pending, refresh } = useLoader(() => {
  const q: PlaceQuery = { page: page.value, limit: LIMIT, type: view.value === 'all' ? undefined : view.value, search: term.value || undefined }
  Object.assign(q, sort.value === 'newest' ? { sortBy: 'createdAt', order: 'DESC' } : { sortBy: 'name', order: 'ASC' })
  return api.places.list(q)
}, { watch: [view, sort, page, term] })

/**
 * The rows in a fixed order: active places first (GET /places lists only active
 * ones, so this guards the rule rather than reorders), then the API's order
 * (name or newest, ties broken by id on the server). Array sort is stable.
 */
const rows = computed(() => (data.value ? [...data.value.items].sort((a, b) => Number(b.isActive) - Number(a.isActive)) : []))

const viewItems = [
  { value: 'all' as const, label: 'All' },
  { value: 'LIBRARY' as const, label: 'Libraries' },
  { value: 'CAFE' as const, label: 'Cafés' },
  { value: 'COWORKING' as const, label: 'Coworking' },
  { value: 'OTHER' as const, label: 'Other' },
]

const sortItems = computed<DropdownMenuItem[]>(() => [
  { label: 'Name, A to Z', icon: sort.value === 'name' ? 'i-lucide-check' : undefined, onSelect: () => setQuery({ sort: undefined, page: undefined }) },
  { label: 'Newest first', icon: sort.value === 'newest' ? 'i-lucide-check' : undefined, onSelect: () => setQuery({ sort: 'newest', page: undefined }) },
])

const summary = computed(() => {
  if (!data.value) return ''
  const n = data.value.total
  return `${n} active ${n === 1 ? 'place' : 'places'}`
})

const lg = useMediaQuery('(min-width: 1024px)')
const sm = useMediaQuery('(min-width: 640px)')
const cols = computed(() => {
  if (lg.value) return '18px minmax(0,1.1fr) minmax(0,1.4fr) 150px 72px 96px'
  if (sm.value) return '18px minmax(0,1fr) 72px 96px'
  return '18px minmax(0,1fr) 72px'
})

const creating = ref(false)
function onCreated(place: PlaceDetailResponse) {
  navigateTo(`/admin/places/${place.id}${place.isActive ? '?tab=hours' : ''}`)
}
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Places & seats">
        <ConsoleViewTabs
          v-model="view"
          :items="viewItems"
        />
        <template #actions>
          <UButton
            size="sm"
            icon="i-lucide-plus"
            @click="creating = true"
          >
            <span class="hidden sm:inline">New place</span>
            <span class="sr-only sm:hidden">New place</span>
          </UButton>
        </template>
      </ConsoleHeader>

      <ConsoleFilterBar :summary="summary">
        <UInput
          v-model="search"
          size="sm"
          icon="i-lucide-search"
          placeholder="Search by name"
          maxlength="100"
          aria-label="Search places by name"
          class="w-44 sm:w-56"
          :ui="{ base: 'h-6' }"
        >
          <template
            v-if="search"
            #trailing
          >
            <UButton
              color="neutral"
              variant="link"
              size="xs"
              icon="i-lucide-x"
              aria-label="Clear search"
              class="-mr-1"
              @click="search = ''"
            />
          </template>
        </UInput>
        <UDropdownMenu :items="sortItems">
          <ConsoleChip
            label="Sorted by"
            :value="sort === 'name' ? 'name' : 'newest'"
            icon="i-lucide-arrow-up-down"
          />
        </UDropdownMenu>
      </ConsoleFilterBar>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <div
          v-if="lg && data?.items.length"
          class="grid h-8 items-center gap-x-2 border-b border-default px-4 text-xs text-muted"
          :style="{ gridTemplateColumns: cols }"
          aria-hidden="true"
        >
          <span />
          <span>Name</span>
          <span>Address</span>
          <span>Time zone</span>
          <span>State</span>
          <span class="text-right">Added</span>
        </div>

        <LoadingRows
          v-if="pending && !data"
          variant="console"
          :rows="8"
        />
        <ErrorState
          v-else-if="error"
          compact
          title="Couldn’t load places"
          :message="error"
          :retrying="pending"
          @retry="refresh"
        />
        <EmptyState
          v-else-if="data && !data.items.length && (term || view !== 'all')"
          compact
          icon="i-lucide-search-x"
          :title="term ? `No active places match “${term}”` : 'No active places of this type'"
          description="Inactive places aren’t listed here; open them from their link."
        >
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            @click="search = ''; view = 'all'"
          >
            Show all places
          </UButton>
        </EmptyState>
        <EmptyState
          v-else-if="data && !data.items.length"
          compact
          icon="i-lucide-map"
          title="No active places yet"
          description="Add the first place, then its hours, areas and seats."
        >
          <UButton
            size="sm"
            icon="i-lucide-plus"
            @click="creating = true"
          >
            New place
          </UButton>
        </EmptyState>
        <template v-else-if="data">
          <AdminCatalogPlaceRow
            v-for="place in rows"
            :key="place.id"
            :place="place"
            :cols="cols"
          />
          <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-4 py-4">
            <p class="flex max-w-xl gap-2 text-xs leading-5 text-muted">
              <UIcon
                name="i-lucide-eye-off"
                class="mt-0.5 size-3.5 flex-none"
              />
              <span>
                Only active places are listed: the API’s place list is the public one. An inactive place still opens
                from its link (<span class="font-mono">/admin/places/…</span>), where you can activate it again.
              </span>
            </p>
            <ListPager
              :page="data.page"
              :limit="data.limit"
              :total="data.total"
              @update:page="p => setQuery({ page: p > 1 ? String(p) : undefined })"
            />
          </div>
        </template>
      </div>
    </section>

    <AdminCatalogNewPlaceSlideover
      v-model:open="creating"
      @created="onCreated"
    />
  </div>
</template>
