<script setup lang="ts">
/**
 * Member-style state: a 7 px dot and the member's word ("In your seat").
 * Pass `status` for bookings, or `tone` + `label` for anything else (e.g. "Open now").
 */
import type { BookingStatus } from '#shared/types/api'

const props = defineProps<{
  status?: BookingStatus
  tone?: StateTone
  label?: string
  /** Staff wording instead of member wording. */
  staff?: boolean
}>()

const meta = computed(() => (props.status ? BOOKING_STATUS[props.status] : null))
const tone = computed<StateTone>(() => props.tone ?? meta.value?.tone ?? 'ended')
const text = computed(() => props.label ?? (meta.value ? (props.staff ? meta.value.staff : meta.value.member) : ''))
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <span
      class="size-[7px] flex-none rounded-full"
      :class="TONE[tone].mark"
      aria-hidden="true"
    />
    <span v-if="text || $slots.default"><slot>{{ text }}</slot></span>
  </span>
</template>
