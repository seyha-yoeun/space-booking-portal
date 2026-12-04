<script setup lang="ts">
/**
 * The 48 px bar at the top of a console page: title, view tabs (default slot),
 * actions on the right. Below lg it also carries the button that opens the sidebar.
 */
defineProps<{ title: string }>()
const nav = useConsoleNav()
</script>

<template>
  <header class="flex h-12 flex-none items-center gap-1.5 border-b border-default px-3 sm:px-4">
    <UButton
      class="lg:hidden"
      color="neutral"
      variant="ghost"
      size="sm"
      icon="i-lucide-menu"
      square
      aria-label="Open navigation"
      @click="nav.open = true"
    />
    <h1 class="mr-2.5 font-semibold whitespace-nowrap text-highlighted">
      {{ title }}
    </h1>
    <div class="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
      <slot />
    </div>
    <div
      v-if="$slots.actions"
      class="ml-2 flex flex-none items-center gap-1.5"
    >
      <slot name="actions" />
    </div>
  </header>
</template>
