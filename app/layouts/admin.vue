<script setup lang="ts">
/**
 * Staff console (always dark: every /admin/** route carries `colorMode: 'dark'`,
 * added in nuxt.config, whatever the member preference; dense). Sidebar 232 px from lg; below that it slides in
 * from the left. Pages own everything right of the sidebar: ConsoleHeader,
 * optional ConsoleFilterBar, a scrolling list, and an optional ConsolePanel.
 *
 * Page contract:  definePageMeta({ layout: 'admin', access: 'staff' })
 *   <div class="flex h-full min-h-0">
 *     <section class="flex min-w-0 flex-1 flex-col"> <ConsoleHeader/> … <div class="flex-1 overflow-y-auto">…</div></section>
 *     <ConsolePanel …/>
 *   </div>
 */
import { api } from '~/api'

useHead({
  // Dialogs, menus and toasts are teleported to <body>: give them the console's 13 px text too.
  bodyAttrs: { class: 'text-console' },
  meta: [{ key: 'theme-color', name: 'theme-color', content: '#0B0B0C' }],
})

const nav = useConsoleNav()
const searching = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => (nav.open = false))

// Sidebar badges: overdue checkouts for everyone, pending admin requests for super admins.
// Pages that load these numbers also update them; this keeps them current everywhere else.
const counts = useConsoleCounts()
const session = useSession()
async function refreshCounts() {
  if (document.visibilityState === 'hidden') return
  const [overdue, requests] = await Promise.allSettled([
    api.admin.bookings.list({ status: 'CHECKOUT_OVERDUE', limit: 1 }),
    session.isSuperAdmin.value ? api.auth.adminRequests() : Promise.resolve(null),
  ])
  counts.value = {
    ...counts.value,
    ...(overdue.status === 'fulfilled' ? { overdue: overdue.value.total } : {}),
    ...(requests.status === 'fulfilled' && requests.value ? { adminRequests: requests.value.length } : {}),
  }
}
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  refreshCounts()
  timer = setInterval(refreshCounts, 60_000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="flex h-dvh overflow-hidden bg-default text-console text-default">
    <a
      href="#main"
      class="sr-only z-50 rounded-md bg-inverted px-3 py-2 text-inverted focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
    >Skip to content</a>

    <aside class="hidden w-[232px] flex-none lg:flex">
      <ConsoleSidebar @search="searching = true" />
    </aside>

    <USlideover
      v-model:open="nav.open"
      side="left"
      title="Navigation"
      :ui="{ content: 'max-w-[260px]' }"
    >
      <template #content>
        <ConsoleSidebar
          @navigate="nav.open = false"
          @search="nav.open = false; searching = true"
        />
      </template>
    </USlideover>

    <main
      id="main"
      class="flex min-w-0 flex-1 flex-col"
    >
      <slot />
    </main>

    <ConsoleSearch v-model:open="searching" />
  </div>
</template>
