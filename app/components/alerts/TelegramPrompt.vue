<template>
  <NuxtLink
    to="/account#alerts"
    class="group flex items-center gap-3 border-b border-default py-4 transition-colors duration-150 hover:bg-muted focus-visible:outline-offset-0 md:gap-4"
  >
    <UIcon
      name="i-lucide-send"
      class="size-[18px] flex-none text-muted"
    />
    <span class="min-w-0 flex-1">
      <span class="block text-[0.9375rem] font-medium text-highlighted">Get these alerts on Telegram</span>
      <span class="block text-[0.8125rem] text-muted">Check-in reminders and changes, straight to your phone.</span>
    </span>
    <span class="hidden text-[0.8125rem] font-medium text-toned group-hover:text-default sm:inline">Link Telegram</span>
    <UIcon
      name="i-lucide-chevron-right"
      class="size-4 flex-none text-muted transition-colors group-hover:text-default"
    />
  </NuxtLink>
</template>
