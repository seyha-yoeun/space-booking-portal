<script setup lang="ts">
/**
 * Member app (light). Desktop: a 56 px top bar with the three destinations.
 * Phone: no top bar (pages carry their own back link) and a bottom tab bar.
 * Content is one 1200 px column; pages draw their own hairline sections.
 */
import type { DropdownMenuItem } from '@nuxt/ui'

const route = useRoute()
const session = useSession()

const menu = computed<DropdownMenuItem[][]>(() => [
  [{ type: 'label', label: session.user.value?.name ?? '', description: session.user.value?.email }],
  [{ label: 'Account', icon: 'i-lucide-circle-user', to: '/account' }],
  [{ label: 'Sign out', icon: 'i-lucide-log-out', onSelect: () => session.logout() }],
])
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-default text-default">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-inverted px-3 py-2 text-inverted focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >Skip to content</a>

    <header class="hidden h-14 flex-none items-center gap-10 border-b border-default px-10 md:flex">
      <NuxtLink
        to="/"
        aria-label="Space Booking home"
      >
        <BrandMark />
      </NuxtLink>
      <nav
        class="flex gap-7 text-sm font-medium"
        aria-label="Main"
      >
        <NuxtLink
          v-for="item in MEMBER_NAV"
          :key="item.to"
          :to="item.to"
          class="transition-colors"
          :class="isNavActive(item, route.path) ? 'text-highlighted' : 'text-muted hover:text-default'"
          :aria-current="isNavActive(item, route.path) ? 'page' : undefined"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>
      <div class="ml-auto flex items-center gap-3 text-toned">
        <UButton
          to="/alerts"
          color="neutral"
          variant="ghost"
          icon="i-lucide-bell"
          square
          aria-label="Alerts"
        />
        <UDropdownMenu
          :items="menu"
          :content="{ align: 'end' }"
        >
          <button
            type="button"
            class="rounded-full"
            aria-label="Account menu"
          >
            <UserAvatar :name="session.user.value?.name" />
          </button>
        </UDropdownMenu>
      </div>
    </header>

    <main
      id="main"
      class="mx-auto w-full max-w-[1200px] flex-1 px-5 pt-2 pb-28 md:px-10 md:pt-9 md:pb-24 xl:px-0"
    >
      <slot />
    </main>

    <nav
      class="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-default bg-default/95 pb-safe backdrop-blur-sm md:hidden"
      aria-label="Main"
    >
      <NuxtLink
        v-for="tab in MEMBER_TABS"
        :key="tab.to"
        :to="tab.to"
        class="flex h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors"
        :class="isNavActive(tab, route.path) ? 'text-highlighted' : 'text-muted'"
        :aria-current="isNavActive(tab, route.path) ? 'page' : undefined"
      >
        <UIcon
          :name="tab.icon"
          class="size-[22px]"
        />
        {{ tab.label }}
      </NuxtLink>
    </nav>
  </div>
</template>
