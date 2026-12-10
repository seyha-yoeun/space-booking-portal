<script setup lang="ts">
/**
 * Staff-console state mark: hollow ring = waiting (Reserved), solid dot = live
 * (Checked in, Overdue, No-show), icon = finished (Completed ✓, Cancelled ⃠).
 */
import type { BookingStatus } from '#shared/types/api'

const props = withDefaults(defineProps<{
  status?: BookingStatus
  tone?: StateTone
  mark?: StateMark
  size?: 'sm' | 'md'
}>(), { status: undefined, tone: undefined, mark: undefined, size: 'md' })

const meta = computed(() => (props.status ? BOOKING_STATUS[props.status] : null))
const tone = computed<StateTone>(() => props.tone ?? meta.value?.tone ?? 'ended')
const mark = computed<StateMark>(() => props.mark ?? meta.value?.mark ?? 'dot')
</script>

<template>
  <span
    class="inline-flex flex-none items-center justify-center"
    :class="size === 'sm' ? 'size-3' : 'size-3.5'"
    aria-hidden="true"
  >
    <span
      v-if="mark === 'ring'"
      class="rounded-full border-[1.5px]"
      :class="[TONE[tone].ring, size === 'sm' ? 'size-[9px]' : 'size-2.5']"
    />
    <span
      v-else-if="mark === 'dot'"
      class="rounded-full"
      :class="[TONE[tone].mark, size === 'sm' ? 'size-[7px]' : 'size-2']"
    />
    <UIcon
      v-else
      :name="mark === 'check' ? 'i-lucide-check' : 'i-lucide-ban'"
      class="text-muted"
      :class="size === 'sm' ? 'size-3' : 'size-3.5'"
    />
  </span>
</template>
