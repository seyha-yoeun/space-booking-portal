<script setup lang="ts">
/** Staff console sidebar: mark, search (⌘K), grouped navigation with counts, and the signed-in person. */
import type { DropdownMenuItem } from '@nuxt/ui'

const emit = defineEmits<{ navigate: [], search: [] }>()

const route = useRoute()
const session = useSession()
const counts = useConsoleCounts()

const groups = computed(() => CONSOLE_NAV.map(g => ({
  ...g,
  items: g.items.filter(i => !i.superOnly || session.isSuperAdmin.value),
})))

function countFor(item: NavItem): number | undefined {
  if (!item.count) return undefined
  if (item.count === 'adminRequests' && !session.isSuperAdmin.value) return undefined
  return counts.value[item.count] || undefined
}

const menu = computed<DropdownMenuItem[][]>(() => [
  [{ type: 'label', label: session.user.value?.name ?? '', description: session.user.value?.email }],
  [{ label: 'Account settings', icon: 'i-lucide-circle-user', to: '/admin/account', onSelect: () => emit('navigate') }],
  [
    { label: 'Sign out', icon: 'i-lucide-log-out', onSelect: () => session.logout() },
    { label: 'Sign out everywhere', icon: 'i-lucide-monitor-off', onSelect: () => session.logoutAll() },
  ],
])
</script>

<template>
  <div class="flex h-full w-full flex-col border-r border-default bg-[#FAFAFA] px-2.5 py-3 dark:bg-night-side">
    <NuxtLink
      to="/admin"
      class="flex items-center gap-2 rounded-md px-2 py-1.5"
      @click="emit('navigate')"
    >
      <BrandMark size="sm" />
    </NuxtLink>

    <button
      type="button"
      class="mt-2.5 mb-3.5 flex h-[30px] items-center gap-2 rounded-md border border-accented px-2 text-muted transition-colors hover:text-default"
      @click="emit('search')"
    >
      <UIcon
        name="i-lucide-search"
        class="size-3.5"
      />
      Search
      <UKbd
        value="meta"
        size="sm"
        class="ml-auto"
      /><UKbd
        value="K"
        size="sm"
        class="-ml-1.5"
      />
    </button>

    <nav
      class="flex-1 overflow-y-auto"
      aria-label="Console"
    >
      <div
        v-for="group in groups"
        :key="group.label"
      >
        <p class="px-2 pt-3.5 pb-1.5 text-[11px] text-muted">
          {{ group.label }}
        </p>
        <NuxtLink
          v-for="item in group.items"
          :key="item.to"
          :to="item.to"
          class="flex h-[30px] items-center gap-2.5 rounded-md px-2 transition-colors"
          :class="isNavActive(item, route.path) ? 'bg-accented text-highlighted' : 'text-toned hover:bg-elevated hover:text-default'"
          :aria-current="isNavActive(item, route.path) ? 'page' : undefined"
          @click="emit('navigate')"
        >
          <UIcon
            :name="item.icon"
            class="size-4 flex-none"
          />
          {{ item.label }}
          <span
            v-if="countFor(item)"
            class="num ml-auto text-xs"
            :class="item.count === 'overdue' ? 'text-error' : 'text-warning'"
            :aria-label="item.count === 'overdue' ? `${countFor(item)} overdue` : `${countFor(item)} pending`"
          >{{ countFor(item) }}</span>
        </NuxtLink>
      </div>
    </nav>

    <UDropdownMenu
      :items="menu"
      :content="{ side: 'top', align: 'start' }"
    >
      <button
        type="button"
        class="mt-2 flex items-center gap-2.5 rounded-md border-t border-default px-2 pt-3 pb-1.5 text-left hover:bg-elevated"
      >
        <UserAvatar
          :name="session.user.value?.name"
          size="sm"
        />
        <span class="min-w-0 leading-4">
          <span class="block truncate text-highlighted">{{ session.user.value?.name }}</span>
          <small class="text-xs text-muted">{{ session.user.value ? ROLE[session.user.value.role].label : '' }}</small>
        </span>
      </button>
    </UDropdownMenu>
  </div>
</template>
