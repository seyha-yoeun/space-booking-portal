<script setup lang="ts">
/** Loading placeholder shaped like a day of alert or activity rows: heading, icon circle, title, context, stamp. */
withDefaults(defineProps<{ rows?: number, heading?: boolean, compact?: boolean }>(), { rows: 6, heading: true, compact: false })
</script>

<template>
  <div
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading…</span>
    <USkeleton
      v-if="heading"
      class="mt-6 mb-3 h-3.5 w-16"
    />
    <div :class="!compact && 'border-t border-default'">
      <div
        v-for="i in rows"
        :key="i"
        class="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-3"
        :class="compact ? 'px-2 py-2.5' : 'border-b border-default py-4 last:border-b-0 md:gap-x-4'"
      >
        <USkeleton class="size-8 rounded-full" />
        <div class="flex flex-col gap-2 pt-1">
          <USkeleton
            class="h-3.5 max-w-full"
            :class="i % 3 === 1 ? 'w-48' : i % 3 === 2 ? 'w-36' : 'w-56'"
          />
          <USkeleton class="h-3 w-44 max-w-full" />
        </div>
        <USkeleton class="mt-1 h-3 w-10" />
      </div>
    </div>
  </div>
</template>
