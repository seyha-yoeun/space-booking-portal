<script setup lang="ts">
/** "● Open now  until 21:00": the place's state now, with the quiet detail after it. */
import type { OpenStatus } from './-format'

defineProps<{ status: OpenStatus }>()
</script>

<template>
  <span class="inline-flex items-center gap-x-2 whitespace-nowrap">
    <StatusDot
      :tone="status.tone"
      :label="status.label"
      :class="status.open ? 'text-highlighted' : 'text-toned'"
    />
    <span
      v-if="status.detail"
      class="text-muted"
    >{{ status.detail }}</span>
  </span>
</template>
