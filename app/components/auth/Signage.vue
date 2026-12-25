<script setup lang="ts">
/**
 * The right-hand panel of the signed-out screens (from lg): the reading-room
 * plan, one line in display type and three quiet facts set like signage.
 */
const FACTS = [
  { mark: '01', title: 'Pick a seat on the plan', text: 'Libraries, cafés and coworking rooms.' },
  { mark: '02', title: 'Check in with a QR pass', text: 'Scan it at the front desk.' },
  { mark: '03', title: 'Reminders on Telegram', text: 'Before you start and before you leave.' },
]
</script>

<template>
  <div class="flex h-full flex-col">
    <div class="flex min-h-0 flex-1 items-center justify-center px-12 pt-14 pb-8 xl:px-20">
      <AuthFloorPlan class="h-auto max-h-full w-full max-w-[640px]" />
    </div>
    <div class="border-t border-default px-12 pt-8 pb-10 xl:px-20">
      <p class="text-[2rem] leading-[2.375rem] font-semibold tracking-[-0.03em] text-highlighted">
        <span class="block">Find a seat.</span>
        <span class="block">Check in with your phone.</span>
      </p>
      <dl class="mt-8 grid grid-cols-3 gap-8">
        <div
          v-for="fact in FACTS"
          :key="fact.mark"
          class="border-t border-accented pt-3"
        >
          <dt class="flex items-baseline gap-2 text-[0.8125rem] font-medium text-highlighted">
            <span
              class="font-mono text-xs text-muted"
              aria-hidden="true"
            >{{ fact.mark }}</span>
            {{ fact.title }}
          </dt>
          <dd class="mt-1 pl-[26px] text-[0.8125rem] leading-5 text-muted">
            {{ fact.text }}
          </dd>
        </div>
      </dl>
    </div>
  </div>
</template>
