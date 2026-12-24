<script setup lang="ts">
/**
 * One booking event in the member's words: "You booked W2 · Daun Penh Central
 * Library", "Staff checked you in to A2", "Automatically marked no-show · Q4".
 * `labels` lists every seat when one event covered several (multi-seat booking).
 */
import type { ActivityItem } from '#shared/types/api'

const props = withDefaults(defineProps<{
  item: ActivityItem
  labels?: string[]
  /** Add the place name ("· Daun Penh Central Library"). */
  showPlace?: boolean
}>(), { labels: undefined, showPlace: false })

const seats = computed(() => (props.labels?.length ? props.labels : [props.item.seatLabel]).join(', '))
const event = computed(() => EVENT_TYPE[props.item.type])

/** Staff acting on the member's own booking read better with "you". */
const verb = computed(() => {
  if (props.item.actor === 'OTHER_USER' && props.item.ownBooking) {
    if (props.item.type === 'CHECKED_IN') return 'checked you in to'
    if (props.item.type === 'CHECKED_OUT') return 'checked you out of'
  }
  return event.value.verb
})
</script>

<template>
  <span v-if="item.actor === 'SYSTEM'">
    {{ ACTOR.SYSTEM }} {{ event.label.toLowerCase() }} · <b class="font-mono">{{ seats }}</b>
  </span>
  <span v-else>
    <b>{{ ACTOR[item.actor] }}</b> {{ verb }} <b class="font-mono">{{ seats }}</b>
  </span>
  <span
    v-if="showPlace"
    class="text-muted"
  > · {{ item.placeName }}</span>
</template>
