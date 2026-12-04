<script setup lang="ts">
/** "14:00–16:00" in Geist Mono, in the place's timezone. */
defineProps<{ start: string, end: string, timezone: string }>()
</script>

<template>
  <span class="font-mono whitespace-nowrap"><time :datetime="start">{{ fmtTime(start, timezone) }}</time>–<time :datetime="end">{{ fmtTime(end, timezone) }}</time></span>
</template>
