<template>
  <div
    aria-busy="true"
    aria-live="polite"
  >
    <span class="sr-only">Loading your booking…</span>
    <USkeleton class="h-3 w-44" />
    <USkeleton class="mt-2.5 h-6 w-60" />
    <USkeleton class="mt-2 h-3 w-52" />
    <div class="mt-4 flex items-end justify-between border-b border-default pb-4 md:mt-6 md:pb-5">
      <div>
        <USkeleton class="h-3 w-8" />
        <USkeleton class="mt-2 h-[68px] w-28 md:h-[92px] md:w-36" />
      </div>
      <div class="flex flex-col items-end gap-2">
        <USkeleton class="h-6 w-36" />
        <USkeleton class="h-3 w-14" />
      </div>
    </div>
    <div class="mt-4 flex justify-between">
      <USkeleton class="h-4 w-36" />
      <USkeleton class="h-4 w-20" />
    </div>
    <USkeleton class="mt-2 h-3 w-56" />
    <USkeleton class="mx-auto mt-6 size-[214px] rounded-lg" />
    <div class="mt-6 grid grid-cols-3 gap-2">
      <USkeleton class="h-10" />
      <USkeleton class="h-10" />
      <USkeleton class="h-10" />
    </div>
  </div>
</template>
