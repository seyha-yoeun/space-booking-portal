<script setup lang="ts">
/**
 * Member app (light or dark, see shell/ThemeToggle). One sticky top bar over a
 * scrolling page: 56 px from md with the three destinations, 48 px on phones
 * with the mark, the page title once it scrolls away, the bell and the avatar.
 * Phones also get the bottom tab bar. Content is one 1200 px column; pages
 * draw their own hairline sections and keep their own back link.
 *
 * Navigation answers the tap at once: `navPath` is the destination as soon as
 * a navigation starts, and the direction between tabs (html[data-nav-dir])
 * picks the slide of the page transition on phones (main.css).
 */
const router = useRouter()
const colorMode = useColorMode()

useHead({
  meta: [{ key: 'theme-color', name: 'theme-color', content: computed(() => (colorMode.value === 'dark' ? '#0B0B0C' : '#FFFFFF')) }],
})

const navPath = ref(router.currentRoute.value.path)
const tabIndex = (path: string) => MEMBER_TABS.findIndex(tab => isNavActive(tab, path))

const stopBefore = router.beforeEach((to, from) => {
  navPath.value = to.path
  const a = tabIndex(from.path)
  const b = tabIndex(to.path)
  document.documentElement.dataset.navDir = a >= 0 && b >= 0 && a !== b ? (b > a ? 'forward' : 'back') : 'none'
})
const stopAfter = router.afterEach(() => (navPath.value = router.currentRoute.value.path))
const stopError = router.onError(() => (navPath.value = router.currentRoute.value.path))
onBeforeUnmount(() => {
  stopBefore()
  stopAfter()
  stopError()
  delete document.documentElement.dataset.navDir
})
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-default text-default">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-inverted px-3 py-2 text-inverted focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >Skip to content</a>

    <header
      data-member-header
      class="sticky top-0 z-30 flex h-(--ui-header-height) flex-none items-center gap-3 border-b border-default bg-default/85 pr-2 pl-4 backdrop-blur-xl backdrop-saturate-150 md:gap-10 md:px-10"
    >
      <NuxtLink
        to="/"
        aria-label="Space Booking home"
        class="flex-none rounded-md"
      >
        <BrandMark
          class="md:hidden"
          :with-name="false"
        />
        <BrandMark class="max-md:hidden" />
      </NuxtLink>

      <ShellPhoneTitle class="md:hidden" />

      <nav
        class="hidden h-full items-stretch gap-7 text-sm font-medium md:flex"
        aria-label="Main"
      >
        <NuxtLink
          v-for="item in MEMBER_NAV"
          :key="item.to"
          :to="item.to"
          class="flex items-center transition-colors duration-150"
          :class="isNavActive(item, navPath) ? 'text-highlighted' : 'text-muted hover:text-default'"
          :aria-current="isNavActive(item, navPath) ? 'page' : undefined"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>

      <div class="ml-auto flex flex-none items-center gap-1 text-toned md:gap-3">
        <UButton
          to="/alerts"
          color="neutral"
          variant="ghost"
          icon="i-lucide-bell"
          square
          aria-label="Alerts"
        />
        <ShellAccountMenu />
      </div>
    </header>

    <main
      id="main"
      class="mx-auto w-full max-w-[1200px] flex-1 px-5 pt-4 pb-28 md:px-10 md:pt-9 md:pb-24 xl:px-0"
    >
      <slot />
    </main>

    <ShellTabBar :path="navPath" />
  </div>
</template>
