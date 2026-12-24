<script setup lang="ts">
/**
 * Desktop time bar (board 2): day strip | From | For | the result
 * ("Saturday 5 December · 16 seats free of 26"). One outlined functional group.
 */
import type { DayOption } from '#shared/utils/slots'
import type { DurationChoice, StartChoice, TimeSummary } from './-choice'

defineProps<{
  days: DayOption[]
  todayKey: string
  starts: StartChoice[]
  durations: DurationChoice[]
  summary: TimeSummary
}>()

const date = defineModel<string>('date', { required: true })
const start = defineModel<string | undefined>('start', { required: true })
const duration = defineModel<number | undefined>('duration', { required: true })

const wide = useMediaQuery('(min-width: 1280px)')

const cell = 'h-full w-full rounded-none border-l border-default px-5 flex-col items-start justify-center gap-1 text-left hover:bg-muted focus-visible:outline-offset-[-2px] data-[state=open]:bg-muted disabled:opacity-100'
</script>

<template>
  <div class="flex h-[76px] items-stretch rounded-lg border border-accented">
    <div class="flex flex-none items-center px-2.5">
      <FindDayStrip
        v-model="date"
        :days="days"
        :today-key="todayKey"
        :visible="wide ? 7 : 6"
      />
    </div>

    <USelect
      v-model="start"
      :items="starts"
      aria-label="Start time"
      variant="none"
      :disabled="!starts.length"
      :class="[cell, 'w-32 flex-none xl:w-40']"
      :ui="{ value: 'overflow-visible pointer-events-none', trailing: 'hidden', content: 'min-w-36', itemLabel: 'font-mono' }"
    >
      <template #default>
        <span class="block text-xs text-muted">From</span>
        <span class="flex items-center gap-2 text-[1.0625rem] leading-6 font-medium tracking-[-0.01em] text-highlighted">
          <span class="font-mono">{{ start ?? '––:––' }}</span>
          <UIcon
            name="i-lucide-chevron-down"
            class="size-4 text-muted"
          />
        </span>
      </template>
    </USelect>

    <USelect
      v-model="duration"
      :items="durations"
      aria-label="Length"
      variant="none"
      :disabled="!durations.length"
      :class="[cell, 'w-[200px] flex-none xl:w-[220px]']"
      :ui="{ value: 'overflow-visible pointer-events-none', trailing: 'hidden', content: 'min-w-52', itemDescription: 'font-mono' }"
    >
      <template #default>
        <span class="block text-xs text-muted">For</span>
        <span class="flex items-center gap-2 text-[1.0625rem] leading-6 font-medium tracking-[-0.01em] text-highlighted">
          <span class="whitespace-nowrap">{{ durations.find(d => d.value === duration)?.label ?? '–' }}</span>
          <span
            v-if="durations.find(d => d.value === duration)"
            class="text-sm font-normal whitespace-nowrap text-muted"
          >until <span class="font-mono">{{ durations.find(d => d.value === duration)?.until }}</span></span>
          <UIcon
            name="i-lucide-chevron-down"
            class="size-4 flex-none text-muted"
          />
        </span>
      </template>
    </USelect>

    <div
      class="flex min-w-0 flex-1 flex-col items-end justify-center border-l border-default px-5 text-right"
      aria-live="polite"
    >
      <p class="mb-1 truncate text-xs text-muted">
        {{ summary.dateLong }}
      </p>
      <p class="text-[1.0625rem] leading-6 font-semibold whitespace-nowrap text-highlighted">
        <USkeleton
          v-if="summary.free === null && !summary.closed"
          class="inline-block h-4 w-36 align-middle"
        />
        <span
          v-else-if="summary.closed"
          class="text-toned"
        >Closed at this time</span>
        <template v-else-if="summary.free === 0">
          No seats free <span class="font-normal text-muted">of {{ summary.total }}</span>
        </template>
        <template v-else>
          <span class="text-free">{{ summary.free }} {{ summary.free === 1 ? 'seat' : 'seats' }} free</span> of {{ summary.total }}
        </template>
      </p>
    </div>
  </div>
</template>
