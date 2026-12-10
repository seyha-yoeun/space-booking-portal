<script setup lang="ts">
/** Section title (20 / 28 · 600) with an optional quiet hint and right-hand controls. */
defineProps<{
  title: string
  hint?: string
  as?: 'h2' | 'h3'
}>()
</script>

<template>
  <div class="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
    <component
      :is="as ?? 'h2'"
      class="text-title text-highlighted"
    >
      {{ title }}
      <small
        v-if="hint"
        class="ml-2.5 text-sm font-normal tracking-normal text-muted"
      >{{ hint }}</small>
    </component>
    <div
      v-if="$slots.default"
      class="flex flex-wrap items-center gap-x-5 gap-y-2"
    >
      <slot />
    </div>
  </div>
</template>
