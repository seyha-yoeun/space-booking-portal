<script setup lang="ts">
/**
 * Staff console (dark, dense). Sidebar 232 px from lg; below that it slides in
 * from the left. Pages own everything right of the sidebar: ConsoleHeader,
 * optional ConsoleFilterBar, a scrolling list, and an optional ConsolePanel.
 *
 * Page contract:  definePageMeta({ layout: 'admin', access: 'staff' })
 *   <div class="flex h-full min-h-0">
 *     <section class="flex min-w-0 flex-1 flex-col"> <ConsoleHeader/> … <div class="flex-1 overflow-y-auto">…</div></section>
 *     <ConsolePanel …/>
 *   </div>
 */
useHead({
  htmlAttrs: { class: 'dark' },
  // Dialogs, menus and toasts are teleported to <body>: give them the console's 13 px text too.
  bodyAttrs: { class: 'text-console' },
  meta: [{ name: 'theme-color', content: '#0B0B0C' }],
})

const nav = useConsoleNav()
const searching = ref(false)
const route = useRoute()
watch(() => route.fullPath, () => (nav.open = false))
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
