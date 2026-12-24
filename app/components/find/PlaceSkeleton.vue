<script setup lang="ts">
/** Loading shape of the place page: title, time bar and a three-area plan. */
</script>

<template>
  <div
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading the place…</span>
    <USkeleton class="mt-2 h-3.5 w-40 max-md:hidden" />
    <USkeleton class="mt-4 h-8 w-4/5 max-w-[560px] md:h-11" />
    <USkeleton class="mt-3 h-4 w-3/5 max-w-[420px]" />
    <USkeleton class="mt-6 h-[58px] w-full rounded-lg md:mt-8 lg:h-[76px]" />
    <div class="mt-9 hidden items-center justify-between md:flex">
      <USkeleton class="h-6 w-56" />
      <USkeleton class="h-6 w-80" />
    </div>
    <div class="-mx-5 mt-6 md:mx-0 md:mt-4 md:grid md:grid-cols-3 md:rounded-lg md:border md:border-accented">
      <div
        v-for="i in 3"
        :key="i"
        class="border-t border-default px-5 pt-4 pb-5 md:border-t-0 md:px-6 md:pt-5 md:pb-6 md:not-first:border-l"
      >
        <USkeleton class="h-4 w-36" />
        <USkeleton class="mt-2 h-3 w-48" />
        <LoadingRows
          variant="tiles"
          :rows="i === 2 ? 4 : 6"
          class="mt-4"
        />
      </div>
    </div>
  </div>
</template>
