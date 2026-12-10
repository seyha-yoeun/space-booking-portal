<script setup lang="ts">
/**
 * Skeleton placeholder shaped like the content that is coming.
 * `console`: 38 px hairline rows; `list`: member list rows (title + meta); `tiles`: a seat grid.
 */
withDefaults(defineProps<{
  variant?: 'console' | 'list' | 'tiles'
  rows?: number
}>(), { variant: 'list', rows: 4 })
</script>

<template>
  <div
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading…</span>
    <template v-if="variant === 'console'">
      <div
        v-for="i in rows"
        :key="i"
        class="flex h-[38px] items-center gap-4 border-b border-default px-4"
      >
        <USkeleton class="size-2 rounded-full" />
        <USkeleton class="h-3 w-8" />
        <USkeleton class="h-3 w-40" />
        <USkeleton class="hidden h-3 w-28 sm:block" />
        <USkeleton class="h-3 w-20" />
        <USkeleton class="ml-auto hidden h-3 w-24 md:block" />
      </div>
    </template>
    <template v-else-if="variant === 'tiles'">
      <div class="flex flex-wrap gap-2">
        <USkeleton
          v-for="i in rows"
          :key="i"
          class="size-14 rounded-md"
        />
      </div>
    </template>
    <template v-else>
      <div
        v-for="i in rows"
        :key="i"
        class="flex items-center justify-between gap-6 border-b border-default py-5"
      >
        <div class="flex flex-col gap-2">
          <USkeleton class="h-4 w-56 max-w-[60vw]" />
          <USkeleton class="h-3 w-36" />
        </div>
        <USkeleton class="h-4 w-24" />
      </div>
    </template>
  </div>
</template>
