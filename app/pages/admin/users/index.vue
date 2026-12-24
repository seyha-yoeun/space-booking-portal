<script setup lang="ts">
/**
 * Staff console · Users. Saved views (`?view=`), search (`?q=`, the ⌘K palette
 * links here), sort (`?sort=`), pages (`?page=`) and the account panel (`?id=`,
 * `?tab=`) all live in the URL.
 *
 * GET /admin/users filters by one role, isActive, deleted and q. Two views need
 * more than one query: "Staff" merges ADMIN and SUPER_ADMIN, and "Unverified"
 * has no API filter, so it scans the newest accounts (see `collect`).
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import { useDebounceFn } from '@vueuse/core'
import type { ListUsersQuery, SortOrder, UserResponse, UserSortField } from '#shared/types/api'
import { api } from '~/api'
import type { UserPanelTab } from '~/components/admin/people/UserPanel.vue'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Users' })

type View = 'all' | 'members' | 'staff' | 'suspended' | 'unverified' | 'closed' | 'requests'
type Sort = 'newest' | 'oldest' | 'name' | 'email'

const VIEWS: View[] = ['all', 'members', 'staff', 'suspended', 'unverified', 'closed', 'requests']
const SORTS: Record<Sort, { label: string, sortBy: UserSortField, order: SortOrder }> = {
  newest: { label: 'Newest first', sortBy: 'createdAt', order: 'DESC' },
  oldest: { label: 'Oldest first', sortBy: 'createdAt', order: 'ASC' },
  name: { label: 'Name', sortBy: 'name', order: 'ASC' },
  email: { label: 'Email', sortBy: 'email', order: 'ASC' },
}
const TABS: UserPanelTab[] = ['overview', 'sessions', 'alerts', 'activity']
const PAGE_SIZE = 50
/** Merged / scanned views read the API in pages of 100, at most this many pages. */
const SCAN_PAGE = 100
const SCAN_PAGES = 10

const route = useRoute()
const router = useRouter()
const session = useSession()
const counts = useConsoleCounts()
const wide = useMediaQuery('(min-width: 768px)')

// ── URL state ────────────────────────────────────────────────────────────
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
  router.replace({ query })
}

const view = computed<View>({
  get: () => {
    const v = param('view') as View
    if (!VIEWS.includes(v)) return 'all'
    return v === 'requests' && !session.isSuperAdmin.value ? 'all' : v
  },
  set: v => setQuery({ view: v === 'all' ? null : v, page: null }),
})
const q = computed(() => param('q').trim().slice(0, 100))
const sort = computed<Sort>({
  get: () => (param('sort') in SORTS ? param('sort') as Sort : 'newest'),
  set: v => setQuery({ sort: v === 'newest' ? null : v, page: null }),
})
const page = computed(() => Math.max(1, Number.parseInt(param('page'), 10) || 1))
const selectedId = computed(() => param('id') || null)
const tab = computed<UserPanelTab>({
  get: () => (TABS.includes(param('tab') as UserPanelTab) ? param('tab') as UserPanelTab : 'overview'),
  set: v => setQuery({ tab: v === 'overview' ? null : v }),
})

function select(id: string | null) {
  setQuery({ id, tab: null })
}

// Search box: typed locally, written to ?q= after a pause.
const term = ref(q.value)
watch(q, (v) => {
  if (v !== term.value.trim()) term.value = v
})
const pushTerm = useDebounceFn(() => setQuery({ q: term.value.trim() || null, page: null }), 300)
watch(term, () => void pushTerm())

// ── Data ─────────────────────────────────────────────────────────────────
/** Bumped after any change, so lists, counts and the panel reload. */
const version = ref(0)

const stats = useLoader(() => api.admin.users.stats(), { watch: [version] })

const requests = useLoader(
  () => (session.isSuperAdmin.value ? api.auth.adminRequests() : Promise.resolve([])),
  { watch: [version] },
)
watch(() => requests.data.value, (list) => {
  if (list && session.isSuperAdmin.value) counts.value.adminRequests = list.length
})
const visibleRequests = computed(() => {
  const term = q.value.toLowerCase()
  return (requests.data.value ?? []).filter(r => !term || r.name.toLowerCase().includes(term) || r.email.toLowerCase().includes(term))
})

interface UserPage { items: UserResponse[], page: number, limit: number, total: number, partial: boolean }
interface Collected { key: string, items: UserResponse[], partial: boolean }
let collected: Collected | null = null

/** Reads pages of `query` until `enough` matches are found, the list ends, or the scan limit is hit. */
async function collect(query: ListUsersQuery, keep: (u: UserResponse) => boolean, enough?: number) {
  const items: UserResponse[] = []
  let next = 1
  let total = 0
  do {
    const res = await api.admin.users.list({ ...query, page: next, limit: SCAN_PAGE })
    total = res.total
    items.push(...res.items.filter(keep))
    next++
    if (enough !== undefined && items.length >= enough) return { items, partial: false }
  } while ((next - 1) * SCAN_PAGE < total && next <= SCAN_PAGES)
  return { items, partial: (next - 1) * SCAN_PAGE < total }
}

function compare(s: Sort) {
  return (a: UserResponse, b: UserResponse) => {
    switch (s) {
      case 'oldest': return a.createdAt.localeCompare(b.createdAt)
      case 'name': return a.name.toLowerCase().localeCompare(b.name.toLowerCase())
      case 'email': return a.email.toLowerCase().localeCompare(b.email.toLowerCase())
      default: return b.createdAt.localeCompare(a.createdAt)
    }
  }
}

async function loadUsers(): Promise<UserPage | null> {
  if (view.value === 'requests') return null
  const s = SORTS[sort.value]
  const base: ListUsersQuery = { q: q.value || undefined, sortBy: s.sortBy, order: s.order }
  const direct: Partial<Record<View, ListUsersQuery>> = {
    all: {},
    members: { role: 'USER' },
    suspended: { isActive: false },
    closed: { deleted: true },
  }
  const filter = direct[view.value]
  if (filter) {
    const res = await api.admin.users.list({ ...base, ...filter, page: page.value, limit: PAGE_SIZE })
    return { ...res, partial: false }
  }

  // Merged views: collect once per (view, query, version), then page in the browser.
  const key = JSON.stringify([view.value, base, version.value])
  if (collected?.key !== key) {
    if (view.value === 'staff') {
      const [admins, supers] = await Promise.all([
        collect({ ...base, role: 'ADMIN' }, () => true),
        collect({ ...base, role: 'SUPER_ADMIN' }, () => true),
      ])
      collected = { key, items: [...admins.items, ...supers.items].sort(compare(sort.value)), partial: admins.partial || supers.partial }
    }
    else {
      const known = q.value ? undefined : (stats.data.value ?? await api.admin.users.stats().catch(() => null))?.unverified
      const found = await collect(base, u => !u.emailVerifiedAt, known)
      collected = { key, ...found }
    }
  }
  const start = (page.value - 1) * PAGE_SIZE
  return { items: collected.items.slice(start, start + PAGE_SIZE), page: page.value, limit: PAGE_SIZE, total: collected.items.length, partial: collected.partial }
}

const list = useLoader(loadUsers, { watch: [view, q, sort, page, version] })
const users = computed(() => list.data.value)

// Past the last page (e.g. after a search narrowed the list): go to the last one.
watch(users, (p) => {
  if (p && !p.items.length && p.total > 0 && p.page > 1) setQuery({ page: Math.ceil(p.total / p.limit) })
})

function changed() {
  version.value++
}

function onCreated(u: UserResponse) {
  changed()
  select(u.id)
}

// ── View chrome ──────────────────────────────────────────────────────────
const views = computed(() => [
  { value: 'all' as const, label: 'All' },
  { value: 'members' as const, label: 'Members' },
  { value: 'staff' as const, label: 'Staff' },
  { value: 'suspended' as const, label: 'Suspended' },
  { value: 'unverified' as const, label: 'Unverified' },
  { value: 'closed' as const, label: 'Closed' },
  ...(session.isSuperAdmin.value
    ? [{ value: 'requests' as const, label: 'Admin requests', count: requests.data.value?.length ?? null, alert: true }]
    : []),
])

const sortItems = computed<DropdownMenuItem[]>(() => (Object.keys(SORTS) as Sort[]).map(k => ({
  label: SORTS[k].label,
  type: 'checkbox',
  checked: sort.value === k,
  onSelect: () => (sort.value = k),
})))

const summary = computed(() => {
  if (view.value === 'requests') {
    const n = visibleRequests.value.length
    return requests.data.value && n ? `${n} waiting · oldest first` : ''
  }
  const p = users.value
  if (!p) return ''
  const n = `${p.total.toLocaleString('en-GB')} ${p.total === 1 ? 'account' : 'accounts'}`
  return p.partial ? `${n} among the newest ${(SCAN_PAGE * SCAN_PAGES).toLocaleString('en-GB')}` : n
})

const EMPTY: Record<Exclude<View, 'requests'>, { title: string, description: string, icon: string }> = {
  all: { title: 'No accounts yet', description: 'Accounts appear here when people register or you create one.', icon: 'i-lucide-users' },
  members: { title: 'No members yet', description: 'Member accounts appear here when people register.', icon: 'i-lucide-users' },
  staff: { title: 'No staff accounts', description: 'Admins and super admins appear here.', icon: 'i-lucide-shield' },
  suspended: { title: 'No suspended accounts', description: 'Accounts you suspend appear here until they are reactivated.', icon: 'i-lucide-user-check' },
  unverified: { title: 'Everyone has confirmed their email', description: 'Accounts waiting for email confirmation appear here.', icon: 'i-lucide-mail-check' },
  closed: { title: 'No closed accounts', description: 'Closed accounts appear here and can be restored.', icon: 'i-lucide-archive' },
}

const cols = computed(() => (wide.value
  ? 'minmax(160px,1.2fr) minmax(160px,1.5fr) 92px 136px 64px 44px'
  : 'minmax(0,1fr) auto 40px'))
const requestCols = computed(() => (wide.value
  ? 'minmax(160px,1.2fr) minmax(160px,1.5fr) 72px 160px'
  : 'minmax(0,1fr) 160px'))

const fallbackName = computed(() => {
  const id = selectedId.value
  return users.value?.items.find(u => u.id === id)?.name ?? requests.data.value?.find(r => r.id === id)?.name
})

const creating = ref(false)
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Users">
        <ConsoleViewTabs
          v-model="view"
          :items="views"
        />
        <template #actions>
          <UButton
            size="sm"
            icon="i-lucide-plus"
            :aria-label="wide ? undefined : 'New account'"
            @click="creating = true"
          >
            <span class="hidden sm:inline">New account</span>
          </UButton>
        </template>
      </ConsoleHeader>

      <ConsoleFilterBar :summary="summary">
        <UInput
          v-model="term"
          size="sm"
          icon="i-lucide-search"
          placeholder="Search name or email"
          aria-label="Search accounts by name or email"
          class="w-full sm:w-60"
          :maxlength="100"
          :ui="{ trailing: 'pe-1' }"
        >
          <template
            v-if="term"
            #trailing
          >
            <UButton
              color="neutral"
              variant="ghost"
              size="xs"
              icon="i-lucide-x"
              square
              aria-label="Clear search"
              @click="term = ''"
            />
          </template>
        </UInput>
        <UDropdownMenu
          v-if="view !== 'requests'"
          :items="sortItems"
          :content="{ align: 'start' }"
        >
          <ConsoleChip
            label="Sorted by"
            :value="SORTS[sort].label"
            icon="i-lucide-arrow-down-up"
            :active="sort !== 'newest'"
          />
        </UDropdownMenu>
      </ConsoleFilterBar>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <!-- Admin requests -->
        <template v-if="view === 'requests'">
          <LoadingRows
            v-if="requests.pending.value && !requests.data.value"
            variant="console"
            :rows="4"
          />
          <ErrorState
            v-else-if="requests.error.value"
            compact
            :message="requests.error.value"
            :retrying="requests.pending.value"
            @retry="requests.refresh"
          />
          <EmptyState
            v-else-if="!visibleRequests.length"
            compact
            icon="i-lucide-shield-check"
            :title="q ? `No requests match “${q}”` : 'No admin requests waiting'"
            :description="q ? 'Try another name or email.' : 'When someone registers as an admin and confirms their email, their request appears here for you to approve or reject.'"
          />
          <template v-else>
            <div
              class="sticky top-0 z-[1] grid h-[34px] items-center gap-x-2 border-b border-default bg-muted px-4 text-xs text-muted"
              :style="{ gridTemplateColumns: requestCols }"
              aria-hidden="true"
            >
              <span>Name</span>
              <span class="hidden md:block">Email</span>
              <span class="hidden md:block">Requested</span>
              <span />
            </div>
            <AdminPeopleRequestList
              :items="visibleRequests"
              :selected-id="selectedId"
              :cols="requestCols"
              @select="select"
              @decided="changed"
            />
          </template>
        </template>

        <!-- Accounts -->
        <template v-else>
          <LoadingRows
            v-if="list.pending.value && !users"
            variant="console"
            :rows="12"
          />
          <ErrorState
            v-else-if="list.error.value"
            compact
            :message="list.error.value"
            :retrying="list.pending.value"
            @retry="list.refresh"
          />
          <EmptyState
            v-else-if="users && !users.items.length && q"
            compact
            icon="i-lucide-search-x"
            :title="`No accounts match “${q}”`"
            description="Search looks at names and email addresses."
          >
            <UButton
              size="sm"
              color="neutral"
              variant="outline"
              @click="term = ''"
            >
              Clear search
            </UButton>
          </EmptyState>
          <EmptyState
            v-else-if="users && !users.items.length"
            compact
            :icon="EMPTY[view].icon"
            :title="EMPTY[view].title"
            :description="EMPTY[view].description"
          />
          <template v-else-if="users">
            <div
              class="sticky top-0 z-[1] grid h-[34px] items-center gap-x-2 border-b border-default bg-muted px-4 text-xs text-muted"
              :style="{ gridTemplateColumns: cols }"
              aria-hidden="true"
            >
              <span>Name</span>
              <span class="hidden md:block">Email</span>
              <span class="hidden md:block">Role</span>
              <span>State</span>
              <span class="hidden text-right md:block">No-shows</span>
              <span class="text-right">Age</span>
            </div>
            <div
              :class="list.pending.value ? 'opacity-60 transition-opacity' : ''"
              :aria-busy="list.pending.value"
            >
              <AdminPeopleUserRow
                v-for="u in users.items"
                :key="u.id"
                :user="u"
                :cols="cols"
                :selected="selectedId === u.id"
                @select="select(u.id)"
              />
            </div>
            <p
              v-if="users.partial"
              class="flex items-center gap-2 px-4 py-3 text-xs text-muted"
            >
              <UIcon
                name="i-lucide-info"
                class="size-3.5"
              />
              Only the newest {{ (SCAN_PAGE * SCAN_PAGES).toLocaleString('en-GB') }} accounts were checked. Search by name or email to find older ones.
            </p>
            <ListPager
              class="px-4 py-2"
              :page="users.page"
              :limit="users.limit"
              :total="users.total"
              @update:page="setQuery({ page: $event === 1 ? null : $event })"
            />
          </template>
        </template>
      </div>
    </section>

    <AdminPeopleUserPanel
      v-model:tab="tab"
      :user-id="selectedId"
      :version="version"
      :fallback-name="fallbackName"
      @close="select(null)"
      @changed="changed"
    />

    <AdminPeopleCreateUserModal
      v-model:open="creating"
      @created="onCreated"
    />
  </div>
</template>
