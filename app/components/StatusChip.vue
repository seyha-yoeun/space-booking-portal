<script setup lang="ts">
/** Staff chip: mark + staff word in a small dark pill ("○ Reserved", "● Checked in"). */
import type { BookingStatus } from '#shared/types/api'

const props = defineProps<{
  status: BookingStatus
  /** Override the word (e.g. "Overdue 34 min"). */
  label?: string
}>()

const meta = computed(() => BOOKING_STATUS[props.status])
</script>

<template>
  <span class="inline-flex h-[22px] items-center gap-[7px] rounded-[5px] bg-elevated px-2 text-xs whitespace-nowrap text-toned">
    <StatusMark
      :status="status"
      size="sm"
    />
    {{ label ?? meta.staff }}
  </span>
</template>
