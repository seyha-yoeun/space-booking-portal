<script setup lang="ts">
/**
 * Staff console · API clients: partner keys. GET /admin/api-clients (sort
 * `?sort=`, `?page=`), the client panel (`?id=`), create, edit, deactivate and
 * rotate. A full key appears only in the create / rotate answer and is shown
 * once in ApiKeyDialog.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import type { ApiClientSortField, ApiClientWithKeyResponse, SortOrder } from '#shared/types/api'
import { api } from '~/api'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'API clients' })

type Sort = 'name' | 'newest'
const SORTS: Record<Sort, { label: string, sortBy: ApiClientSortField, order: SortOrder }> = {
  name: { label: 'Name', sortBy: 'name', order: 'ASC' },
  newest: { label: 'Newest first', sortBy: 'createdAt', order: 'DESC' },
}
const PAGE_SIZE = 50

const route = useRoute()
const router = useRouter()
const wide = useMediaQuery('(min-width: 768px)')

function param(key: string): string {
  const v = route.query[key]
  const s = Array.isArray(v) ? v[0] : v
  return typeof s === 'string' ? s : ''
}
/** Merges `patch` into the query; null or '' removes a key. */
function setQuery(patch: Record<string, string | number | null>) {
  const merged = { ...route.query, ...patch }
  const query = Object.fromEntries(Object.entries(merged).flatMap(([k, v]) => {
    const s = Array.isArray(v) ? v[0] : v
    return s === null || s === undefined || s === '' ? [] : [[k, String(s)]]
  }))
  return router.replace({ query })
}

const sort = computed<Sort>({
  get: () => (param('sort') === 'newest' ? 'newest' : 'name'),
  set: v => setQuery({ sort: v === 'name' ? null : v, page: null }),
})
const page = computed(() => Math.max(1, Number.parseInt(param('page'), 10) || 1))
const selectedId = computed(() => param('id') || null)
function select(id: string | null) {
  return setQuery({ id })
}

const version = ref(0)
const { data, error, pending, refresh } = useLoader(
  () => api.admin.apiClients.list({ sortBy: SORTS[sort.value].sortBy, order: SORTS[sort.value].order, page: page.value, limit: PAGE_SIZE }),
  { watch: [sort, page, version] },
)

const sortItems = computed<DropdownMenuItem[]>(() => (Object.keys(SORTS) as Sort[]).map(k => ({
  label: SORTS[k].label,
  type: 'checkbox',
  checked: sort.value === k,
  onSelect: () => (sort.value = k),
})))

const summary = computed(() => {
  if (!data.value) return ''
  const active = data.value.items.filter(c => c.isActive).length
  const n = data.value.total
  return `${n} ${n === 1 ? 'client' : 'clients'}${data.value.total <= data.value.limit ? ` · ${active} active` : ''}`
})

const creating = ref(false)
const keyShown = ref(false)
const fresh = ref<{ client: ApiClientWithKeyResponse, rotated: boolean } | null>(null)

function showKey(client: ApiClientWithKeyResponse, rotated: boolean) {
  fresh.value = { client, rotated }
  keyShown.value = true
}
async function onCreated(client: ApiClientWithKeyResponse) {
  version.value++
  // Open the panel first: on narrow screens it is a slide-over, and the key
  // dialog must be the top layer.
  await select(client.id)
  await nextTick()
  showKey(client, false)
}
// The key leaves memory as soon as the dialog closes.
watch(keyShown, (v) => {
  if (!v) setTimeout(() => (fresh.value = keyShown.value ? fresh.value : null), 300)
})

const cols = computed(() => (wide.value
  ? '18px minmax(160px,1fr) 104px minmax(140px,1.2fr) 80px'
  : '18px minmax(0,1fr) 64px'))
const fallbackName = computed(() => data.value?.items.find(c => c.id === selectedId.value)?.name)
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="API clients">
        <template #actions>
          <UButton
            size="sm"
            icon="i-lucide-plus"
            :aria-label="wide ? undefined : 'New API client'"
            @click="creating = true"
          >
            <span class="hidden sm:inline">New client</span>
          </UButton>
        </template>
      </ConsoleHeader>

      <ConsoleFilterBar :summary="summary">
        <UDropdownMenu
          :items="sortItems"
          :content="{ align: 'start' }"
        >
          <ConsoleChip
            label="Sorted by"
            :value="SORTS[sort].label"
            icon="i-lucide-arrow-down-up"
            :active="sort !== 'name'"
          />
        </UDropdownMenu>
      </ConsoleFilterBar>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <LoadingRows
          v-if="pending && !data"
          variant="console"
          :rows="4"
        />
        <ErrorState
          v-else-if="error"
          compact
          :message="error"
          :retrying="pending"
          @retry="refresh"
        />
        <EmptyState
          v-else-if="data && !data.items.length"
          compact
          icon="i-lucide-plug"
          title="No API clients yet"
          description="Create one to give a partner system, such as a library management system, a key."
        >
          <UButton
            size="sm"
            icon="i-lucide-plus"
            @click="creating = true"
          >
            New client
          </UButton>
        </EmptyState>
        <template v-else-if="data">
          <div
            class="sticky top-0 z-[1] grid h-[34px] items-center gap-x-2 border-b border-default bg-muted px-4 text-xs text-muted"
            :style="{ gridTemplateColumns: cols }"
            aria-hidden="true"
          >
            <span />
            <span>Name</span>
            <span class="hidden md:block">Key ID</span>
            <span class="hidden md:block">Scopes</span>
            <span class="text-right">Last used</span>
          </div>
          <div :aria-busy="pending">
            <ConsoleRow
              v-for="c in data.items"
              :key="c.id"
              :cols="cols"
              :selected="selectedId === c.id"
              :aria-label="`${c.name}, ${c.isActive ? 'active' : 'deactivated'}`"
              @select="select(c.id)"
            >
              <StatusMark
                :tone="c.isActive ? 'active' : 'ended'"
                :mark="c.isActive ? 'dot' : 'ban'"
              />
              <span
                class="truncate"
                :class="c.isActive ? 'text-highlighted' : 'text-muted'"
              >{{ c.name }}<span
                v-if="!c.isActive"
                class="text-xs"
              > · deactivated</span></span>
              <span class="hidden font-mono text-[12.5px] md:block">{{ c.keyPrefix }}</span>
              <span class="hidden truncate font-mono text-xs md:block">
                {{ c.scopes.length ? c.scopes.join('  ') : '—' }}
              </span>
              <AdminPeopleAge
                :at="c.lastUsedAt"
                class="text-right text-xs text-muted"
              />
            </ConsoleRow>
          </div>
          <ListPager
            class="px-4 py-2"
            :page="data.page"
            :limit="data.limit"
            :total="data.total"
            @update:page="setQuery({ page: $event === 1 ? null : $event })"
          />
        </template>
      </div>
    </section>

    <AdminPeopleApiClientPanel
      :client-id="selectedId"
      :version="version"
      :fallback-name="fallbackName"
      @close="select(null)"
      @changed="version++"
      @rotated="showKey($event, true)"
    />

    <AdminPeopleApiClientCreateModal
      v-model:open="creating"
      @created="onCreated"
    />
    <AdminPeopleApiKeyDialog
      v-model:open="keyShown"
      :client-name="fresh?.client.name ?? ''"
      :api-key="fresh?.client.apiKey ?? null"
      :rotated="fresh?.rotated"
    />
  </div>
</template>
