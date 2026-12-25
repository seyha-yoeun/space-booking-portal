<script setup lang="ts">
/**
 * The right-hand stamp of a row, in the viewer's timezone: "12 min ago" within
 * the hour, else "14:05"; `due` reads "Due 23:00"; `relative` always relative
 * ("3 h ago"). Ticks on its own, so only the stamp re-renders.
 */
import { dueStamp, rowStamp } from './-alerts'

const props = defineProps<{ at: string, due?: boolean, relative?: boolean }>()

const now = useNow(30_000)
const text = computed(() => {
  if (props.due) return dueStamp(props.at, now.value)
  return props.relative ? fmtRelative(props.at, now.value) : rowStamp(props.at, now.value)
})
/** Clock times are mono; "12 min ago" reads better in the text face with tabular figures. */
const isRelative = computed(() => !props.due && (text.value === 'just now' || text.value.endsWith(' ago') || text.value.startsWith('in ')))
</script>

<template>
  <time
    :datetime="at"
    class="text-xs whitespace-nowrap text-muted"
    :class="isRelative ? 'num' : 'font-mono'"
  ><span
    v-if="due"
    class="font-sans"
  >Due </span>{{ text }}</time>
</template>
