<script setup lang="ts">
/** Loading placeholder shaped like the alert and activity rows (icon, sentence, meta line). */
withDefaults(defineProps<{ rows?: number }>(), { rows: 6 })
</script>

<template>
  <div
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading…</span>
    <div
      v-for="i in rows"
      :key="i"
      class="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 border-b border-default py-4 md:gap-x-4"
    >
      <USkeleton class="size-[18px] rounded-full" />
      <div class="flex flex-col gap-2">
        <USkeleton class="h-4 w-64 max-w-full" />
        <USkeleton class="h-3 w-40" />
      </div>
    </div>
  </div>
</template>
