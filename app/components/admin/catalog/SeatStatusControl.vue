<script setup lang="ts">
/**
 * Segmented control for a seat's status: Active / Maintenance / Unavailable.
 * It does not change by itself: it emits `change` and shows the status it is
 * given, so the parent can confirm and call the API first.
 */
import type { SeatStatus } from '#shared/types/api'
import { SEAT_STATUSES } from '#shared/domain'

defineProps<{
  status: SeatStatus
  busy?: boolean
  disabled?: boolean
}>()

defineEmits<{ change: [status: SeatStatus] }>()
</script>

<template>
  <div
    role="group"
    aria-label="Seat status"
    class="grid grid-cols-3 rounded-md border border-accented p-0.5"
  >
    <button
      v-for="s in SEAT_STATUSES"
      :key="s"
      type="button"
      class="inline-flex h-7 items-center justify-center gap-1.5 rounded-[5px] px-2 text-[0.8125rem] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 disabled:cursor-not-allowed"
      :class="status === s ? 'bg-accented font-medium text-highlighted' : 'text-toned hover:bg-elevated hover:text-default disabled:hover:bg-transparent'"
      :aria-pressed="status === s"
      :disabled="disabled || busy"
      @click="status !== s && $emit('change', s)"
    >
      <UIcon
        :name="SEAT_STATUS[s].icon"
        class="size-3.5"
        :class="status === s ? 'text-highlighted' : 'text-muted'"
      />
      {{ SEAT_STATUS[s].staff }}
    </button>
  </div>
</template>
