<script setup lang="ts">
/**
 * The ink bar at the bottom of the member app that carries the current choice
 * and the one action ("W2, W3 · Sat 5 Dec · 14:00–16:00 · Reserve 2 seats →").
 * Always ink, in either theme. Covers the phone tab bar while shown.
 *
 *   <MemberDock :show="selected.length > 0">
 *     <template #summary>…</template>   seat labels (mono) + one line
 *     <template #facts>…</template>     desktop only: check-in window, change cutoff
 *     <template #action>…</template>    <UButton color="neutral" variant="solid" … class="bg-white text-ink">
 *   </MemberDock>
 */
defineProps<{ show: boolean }>()
</script>

<template>
  <Transition
    enter-active-class="transition duration-200 ease-out"
    enter-from-class="translate-y-full"
    leave-active-class="transition duration-150 ease-in"
    leave-to-class="translate-y-full"
  >
    <div
      v-if="show"
      class="fixed inset-x-0 bottom-0 z-40 bg-ink text-white"
      role="region"
      aria-label="Your selection"
    >
      <div class="mx-auto flex max-w-[1200px] items-center gap-3 px-5 pt-3.5 pb-[max(env(safe-area-inset-bottom),14px)] md:h-20 md:gap-10 md:px-10 md:py-0 xl:px-0">
        <div class="min-w-0 flex-1 md:flex-none">
          <slot name="summary" />
        </div>
        <template v-if="$slots.facts">
          <span
            class="hidden h-9 w-px bg-[#2A2A2A] md:block"
            aria-hidden="true"
          />
          <div class="hidden min-w-0 flex-1 flex-col gap-1 text-[0.8125rem] text-[#BDBDBD] md:flex">
            <slot name="facts" />
          </div>
        </template>
        <div class="ml-auto flex-none">
          <slot name="action" />
        </div>
      </div>
    </div>
  </Transition>
</template>
