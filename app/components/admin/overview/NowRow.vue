<script setup lang="ts">
/** "Now": a hairline row of numbers, one per booking state, each opening the bookings view it counts. */
export interface NowCell {
  key: string
  label: string
  hint: string
  value: number | null
  to: string
  tone: StateTone
  mark: StateMark
  /** Red / amber figure when non-zero (needs doing). */
  urgent?: boolean
}

defineProps<{ cells: NowCell[], error?: string | null }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <section aria-labelledby="now-heading">
    <h2
      id="now-heading"
      class="sr-only"
    >
      Now
    </h2>
    <div class="grid grid-cols-2 border-b border-default sm:grid-cols-3 xl:grid-cols-5">
      <NuxtLink
        v-for="(c, i) in cells"
        :key="c.key"
        :to="c.to"
        :class="i === cells.length - 1 ? 'col-span-2 xl:col-span-1' : ''"
        class="group -mb-px flex min-w-0 flex-col gap-1 border-r border-b border-default px-4 py-3.5 transition-colors outline-none hover:bg-elevated focus-visible:bg-elevated focus-visible:shadow-[inset_2px_0_0_var(--ui-border-inverted)]"
      >
        <span class="flex items-center gap-2 text-xs text-toned">
          <StatusMark
            :tone="c.tone"
            :mark="c.mark"
            size="sm"
          />
          <span class="truncate">{{ c.label }}</span>
        </span>
        <span
          v-if="c.value !== null"
          class="num text-[28px] leading-8 font-semibold tracking-[-0.03em]"
          :class="c.urgent && c.value > 0 ? TONE[c.tone].text : 'text-highlighted'"
        >{{ c.value.toLocaleString('en-GB') }}</span>
        <USkeleton
          v-else-if="!error"
          class="my-1 h-6 w-10"
        />
        <span
          v-else
          class="num text-[28px] leading-8 font-semibold text-dimmed"
          aria-label="Unavailable"
        >–</span>
        <span class="truncate text-xs text-muted">{{ c.hint }}</span>
      </NuxtLink>
    </div>
    <p
      v-if="error"
      class="flex items-center gap-2 border-b border-default px-4 py-2 text-xs text-toned"
      role="alert"
    >
      <UIcon
        name="i-lucide-circle-alert"
        class="size-3.5 text-error"
      />
      {{ error }}
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        icon="i-lucide-rotate-ccw"
        class="ml-auto"
        @click="$emit('retry')"
      >
        Try again
      </UButton>
    </p>
  </section>
</template>
