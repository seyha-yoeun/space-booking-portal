<script setup lang="ts">
/** "Last active 5 min ago", kept current by its own minute clock (only this line re-renders). */
const props = defineProps<{ at: string }>()

const now = useNow(60_000)
const text = computed(() => fmtRelative(props.at, now.value))
</script>

<template>
  <time
    :datetime="at"
    :title="fmtStamp(at)"
  >Last active {{ text }}</time>
</template>
