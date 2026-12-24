<script setup lang="ts">
/**
 * Staff console · Roles. GET /admin/roles (search `?q=`, sort `?sort=`, `?page=`),
 * create, rename and delete. ADMIN, SUPER_ADMIN and USER are built in: the API
 * refuses to rename or delete them (409), so they carry no actions here.
 * Account counts per role come from GET /admin/users/stats.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import type { RoleResponse, RoleSortField, SortOrder } from '#shared/types/api'
import { useDebounceFn } from '@vueuse/core'
import { PROTECTED_ROLES } from '#shared/domain'
import { api } from '~/api'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Roles' })

type Sort = 'id' | 'name'
const SORTS: Record<Sort, { label: string, sortBy: RoleSortField, order: SortOrder }> = {
  id: { label: 'Oldest first', sortBy: 'id', order: 'ASC' },
  name: { label: 'Name', sortBy: 'name', order: 'ASC' },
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
  router.replace({ query })
}

// RoleQueryDto.search: 1..30 characters, uppercased by the API.
const q = computed(() => param('q').trim().slice(0, 30))
const sort = computed<Sort>({
  get: () => (param('sort') === 'name' ? 'name' : 'id'),
  set: v => setQuery({ sort: v === 'id' ? null : v, page: null }),
})
const page = computed(() => Math.max(1, Number.parseInt(param('page'), 10) || 1))

const term = ref(q.value)
watch(q, (v) => {
  if (v !== term.value.trim()) term.value = v
})
const pushTerm = useDebounceFn(() => setQuery({ q: term.value.trim() || null, page: null }), 300)
watch(term, () => void pushTerm())

const { data, error, pending, refresh } = useLoader(
  () => api.admin.roles.list({ search: q.value || undefined, sortBy: SORTS[sort.value].sortBy, order: SORTS[sort.value].order, page: page.value, limit: PAGE_SIZE }),
  { watch: [q, sort, page] },
)
const stats = useLoader(() => api.admin.users.stats())
const accounts = computed(() => new Map((stats.data.value?.byRole ?? []).map(r => [r.role, r.count])))

const isProtected = (r: RoleResponse) => PROTECTED_ROLES.includes(r.name)

const sortItems = computed<DropdownMenuItem[]>(() => (Object.keys(SORTS) as Sort[]).map(k => ({
  label: SORTS[k].label,
  type: 'checkbox',
  checked: sort.value === k,
  onSelect: () => (sort.value = k),
})))

const editing = ref<RoleResponse | null>(null)
const modalOpen = ref(false)
function create() {
  editing.value = null
  modalOpen.value = true
}
function rename(r: RoleResponse) {
  editing.value = r
  modalOpen.value = true
}

const confirm = useConfirm()
const { busy, run } = useAction()
async function remove(r: RoleResponse) {
  const ok = await confirm({
    title: `Delete the ${r.name} role?`,
    description: 'The role is removed for good. This can’t be undone.',
    confirmLabel: 'Delete role',
    destructive: true,
  })
  if (!ok) return
  await run(() => api.admin.roles.remove(r.id), { success: `${r.name} deleted`, error: 'Couldn’t delete the role' })
  await refresh()
}

function rowMenu(r: RoleResponse): DropdownMenuItem[][] {
  return [
    [{ label: 'Rename', icon: 'i-lucide-pencil', onSelect: () => rename(r) }],
    [{ label: 'Delete', icon: 'i-lucide-trash-2', color: 'error', onSelect: () => remove(r) }],
  ]
}

const cols = computed(() => (wide.value ? '56px minmax(160px,320px) 80px 150px minmax(80px,1fr)' : '40px minmax(0,1fr) auto'))
const summary = computed(() => (data.value ? `${data.value.total} ${data.value.total === 1 ? 'role' : 'roles'}` : ''))
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Roles">
        <template #actions>
          <UButton
            size="sm"
            icon="i-lucide-plus"
            @click="create"
          >
            New role
          </UButton>
        </template>
      </ConsoleHeader>

      <ConsoleFilterBar :summary="summary">
        <UInput
          v-model="term"
          size="sm"
          icon="i-lucide-search"
          placeholder="Search roles"
          aria-label="Search roles by name"
          class="w-full sm:w-60"
          :maxlength="30"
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
          :items="sortItems"
          :content="{ align: 'start' }"
        >
          <ConsoleChip
            label="Sorted by"
            :value="SORTS[sort].label"
            icon="i-lucide-arrow-down-up"
            :active="sort !== 'id'"
          />
        </UDropdownMenu>
      </ConsoleFilterBar>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <LoadingRows
          v-if="pending && !data"
          variant="console"
          :rows="5"
        />
        <ErrorState
          v-else-if="error"
          compact
          :message="error"
          :retrying="pending"
          @retry="refresh"
        />
        <EmptyState
          v-else-if="data && !data.items.length && q"
          compact
          icon="i-lucide-search-x"
          :title="`No roles match “${q}”`"
          description="Search looks at role names."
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
          v-else-if="data && !data.items.length"
          compact
          icon="i-lucide-key-round"
          title="No roles"
          description="Create a role to group people."
        />
        <template v-else-if="data">
          <div
            class="sticky top-0 z-[1] grid h-[34px] items-center gap-x-2 border-b border-default bg-muted px-4 text-xs text-muted"
            :style="{ gridTemplateColumns: cols }"
            aria-hidden="true"
          >
            <span>ID</span>
            <span>Name</span>
            <span class="hidden text-right md:block">Accounts</span>
            <span class="hidden pl-6 md:block">Created</span>
            <span />
          </div>
          <ul :aria-busy="pending">
            <li
              v-for="r in data.items"
              :key="r.id"
              class="grid min-h-[38px] items-center gap-x-2 border-b border-default px-4 whitespace-nowrap text-toned"
              :style="{ gridTemplateColumns: cols }"
            >
              <span class="num font-mono text-muted">{{ r.id }}</span>
              <span class="flex min-w-0 items-center gap-2">
                <span class="truncate font-mono font-medium text-highlighted">{{ r.name }}</span>
              </span>
              <span class="num hidden text-right md:block">{{ accounts.get(r.name) ?? '–' }}</span>
              <span class="hidden pl-6 md:block">{{ fmtDay2(r.createdAt) }}</span>
              <span class="flex justify-end">
                <span
                  v-if="isProtected(r)"
                  class="inline-flex items-center gap-1.5 text-xs text-muted"
                  title="Built-in roles decide what people can do, so they can’t be renamed or deleted."
                >
                  <UIcon
                    name="i-lucide-lock"
                    class="size-3.5"
                  />
                  Built-in
                </span>
                <UDropdownMenu
                  v-else
                  :items="rowMenu(r)"
                  :content="{ align: 'end' }"
                >
                  <UButton
                    color="neutral"
                    variant="ghost"
                    size="sm"
                    icon="i-lucide-ellipsis"
                    square
                    :disabled="busy"
                    :aria-label="`Actions for ${r.name}`"
                  />
                </UDropdownMenu>
              </span>
            </li>
          </ul>
          <p class="flex gap-2 px-4 py-3 text-xs leading-[18px] text-muted">
            <UIcon
              name="i-lucide-info"
              class="mt-px size-3.5 flex-none"
            />
            <span>
              ADMIN, SUPER_ADMIN and USER decide what people can do, so they can’t be renamed or deleted.
              Accounts are given one of these; custom roles are names you can keep for later use.
            </span>
          </p>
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

    <AdminPeopleRoleModal
      v-model:open="modalOpen"
      :role="editing"
      @saved="refresh"
    />
  </div>
</template>
