<script setup lang="ts">
/**
 * Suggests linking Telegram when it isn't: one sentence, "Connect" (the
 * account's Alerts section) and a dismiss that lasts for this browser session.
 */
import { useSessionStorage } from '@vueuse/core'

const dismissed = useSessionStorage('sb-telegram-prompt-dismissed', false)
</script>

<template>
  <Transition
    leave-active-class="transition-opacity duration-150 ease-out motion-reduce:transition-none"
    leave-to-class="opacity-0"
  >
    <aside
      v-if="!dismissed"
      aria-label="Telegram alerts"
      class="flex items-center gap-3 rounded-lg border border-default bg-muted py-2 pr-2 pl-3 md:gap-4 md:pl-4"
    >
      <span
        class="flex size-8 flex-none items-center justify-center rounded-full bg-elevated text-toned"
        aria-hidden="true"
      >
        <UIcon
          name="i-lucide-send"
          class="size-4"
        />
      </span>
      <p class="min-w-0 flex-1 text-[0.8125rem] leading-5 text-toned">
        <span class="font-medium text-highlighted">Get these alerts on Telegram.</span>
        <span class="hidden sm:inline"> Check-in reminders and changes, straight to your phone.</span>
      </p>
      <UButton
        to="/account#alerts"
        color="neutral"
        variant="outline"
        size="lg"
        label="Connect"
        class="flex-none bg-default"
      />
      <UButton
        color="neutral"
        variant="ghost"
        size="lg"
        icon="i-lucide-x"
        square
        aria-label="Dismiss Telegram suggestion"
        class="flex-none"
        @click="dismissed = true"
      />
    </aside>
  </Transition>
</template>
