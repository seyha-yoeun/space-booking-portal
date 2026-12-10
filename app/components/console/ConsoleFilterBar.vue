<script setup lang="ts">
/** The 40 px row under the console header: filter chips left, a quiet summary right ("Grouped by status · 142 bookings"). */
defineProps<{ summary?: string }>()
</script>

<template>
  <div class="flex min-h-10 flex-none flex-wrap items-center gap-1.5 border-b border-default px-3 py-1.5 sm:px-4">
    <slot />
    <p
      v-if="summary || $slots.summary"
      class="ml-auto pl-3 text-xs whitespace-nowrap text-muted"
    >
      <slot name="summary">
        {{ summary }}
      </slot>
    </p>
  </div>
</template>
