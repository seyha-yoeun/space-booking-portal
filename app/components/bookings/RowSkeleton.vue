<script setup lang="ts">
/** Loading placeholder shaped like the booking rows (seat, day and place, time, live line). */
withDefaults(defineProps<{ rows?: number }>(), { rows: 4 })
</script>

<template>
  <div
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading your bookings…</span>
    <div
      v-for="i in rows"
      :key="i"
      class="grid grid-cols-[4.25rem_minmax(0,1fr)_1rem] items-center gap-x-4 border-b border-default py-4 md:grid-cols-[7rem_minmax(0,1fr)_10rem_minmax(0,15rem)_1rem] md:gap-x-6 md:py-5"
    >
      <USkeleton class="h-7 w-12 md:h-8 md:w-14" />
      <div class="flex flex-col gap-2">
        <USkeleton class="h-3 w-44 max-w-full" />
        <USkeleton class="h-4 w-56 max-w-full" />
        <USkeleton class="h-3 w-36 md:hidden" />
      </div>
      <div class="hidden flex-col gap-2 md:flex">
        <USkeleton class="h-4 w-24" />
        <USkeleton class="h-3 w-14" />
      </div>
      <USkeleton class="hidden h-4 w-44 md:block" />
      <span />
    </div>
  </div>
</template>
