<script setup lang="ts">
/**
 * A compact age for the last column of console rows ("5 h", "2 d", "3 mo"),
 * with the full viewer-local stamp as a tooltip. Account dates belong to no
 * place, so they are shown in the viewer's timezone.
 */
const props = withDefaults(defineProps<{
  at: string | null
  /** Shown when `at` is null. */
  never?: string
}>(), { never: 'Never' })

const now = useNow(60_000)

const text = computed(() => {
  if (!props.at) return props.never
  const minutes = Math.max(0, minutesBetween(props.at, now.value))
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${Math.floor(minutes)} min`
  const hours = minutes / 60
  if (hours < 24) return `${Math.floor(hours)} h`
  const days = hours / 24
  if (days < 30) return `${Math.floor(days)} d`
  if (days < 365) return `${Math.floor(days / 30)} mo`
  return `${Math.floor(days / 365)} y`
})
</script>

<template>
  <time
    v-if="at"
    :datetime="at"
    :title="fmtStamp(at)"
    class="num"
  >{{ text }}</time>
  <span v-else>{{ text }}</span>
</template>
