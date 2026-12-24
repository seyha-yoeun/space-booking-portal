<script setup lang="ts">
/**
 * Phone and tablet time choice (board 3): a compact Day / From / For bar that
 * opens a bottom sheet with the same choices, and the result line under it
 * ("16 free of 26 seats · Up to 2 seats"). Choices apply as they are tapped.
 */
import type { DayOption } from '#shared/utils/slots'
import type { DurationChoice, StartChoice, TimeSummary } from './-choice'
import { dayWords } from './-format'

const props = defineProps<{
  days: DayOption[]
  todayKey: string
  starts: StartChoice[]
  durations: DurationChoice[]
  summary: TimeSummary
  /** Right side of the result line, e.g. "Up to 2 seats". */
  limitText: string
}>()

const date = defineModel<string>('date', { required: true })
const start = defineModel<string | undefined>('start', { required: true })
const duration = defineModel<number | undefined>('duration', { required: true })

const open = ref(false)
const dayText = computed(() => (date.value === props.todayKey ? 'Today' : dayWords(date.value).short))
const current = computed(() => props.durations.find(d => d.value === duration.value))

const chip = 'flex h-11 items-center justify-center rounded-md border text-[0.9375rem] transition-colors duration-150'
const on = 'border-inverted bg-inverted text-inverted'
const off = 'border-accented text-highlighted hover:bg-muted'
</script>

<template>
  <div>
    <div class="grid h-[58px] grid-cols-[1.2fr_1fr_0.8fr] rounded-lg border border-accented">
      <button
        v-for="(c, i) in [
          { label: 'Day', value: dayText, mono: false },
          { label: 'From', value: start ?? '––:––', mono: true },
          { label: 'For', value: current?.short ?? '–', mono: false },
        ]"
        :key="c.label"
        type="button"
        class="flex min-w-0 flex-col justify-center px-3 text-left transition-colors duration-150 first:rounded-l-lg last:rounded-r-lg hover:bg-muted focus-visible:outline-offset-[-2px]"
        :class="i > 0 ? 'border-l border-default' : ''"
        :aria-label="`${c.label}: ${c.value}. Change the time`"
        aria-haspopup="dialog"
        @click="open = true"
      >
        <span class="text-[0.6875rem] leading-4 text-muted">{{ c.label }}</span>
        <span
          class="truncate text-[0.9375rem] leading-5 font-medium text-highlighted"
          :class="c.mono ? 'font-mono' : ''"
        >{{ c.value }}</span>
      </button>
    </div>

    <div
      class="mt-3 flex items-center justify-between gap-4 text-[0.8125rem] text-muted"
      aria-live="polite"
    >
      <span>
        <USkeleton
          v-if="summary.free === null && !summary.closed"
          class="inline-block h-3.5 w-32 align-middle"
        />
        <template v-else-if="summary.closed">Closed at this time</template>
        <template v-else><b class="font-semibold text-free">{{ summary.free }} free</b> of {{ summary.total }} seats</template>
      </span>
      <span class="text-right">{{ limitText }}</span>
    </div>

    <UDrawer
      v-model:open="open"
      title="Choose a time"
      :description="`${dayWords(date).long}${current && start ? ` · ${start}–${current.until}` : ''}`"
      :ui="{ container: 'gap-0 p-0', header: 'px-5 pt-1 pb-4', body: 'px-5', footer: 'px-5 pt-4 pb-[max(env(safe-area-inset-bottom),20px)] border-t border-default', title: 'text-base font-semibold', description: 'text-[0.8125rem] text-muted' }"
    >
      <template #body>
        <section class="border-t border-default py-4">
          <h3 class="mb-2 text-xs text-muted">
            Day
          </h3>
          <FindDayStrip
            v-model="date"
            :days="days"
            :today-key="todayKey"
            size="sm"
          />
        </section>
        <section class="border-t border-default py-4">
          <h3 class="mb-2 text-xs text-muted">
            From
          </h3>
          <p
            v-if="!starts.length"
            class="text-[0.8125rem] text-muted"
          >
            No start times left on this day.
          </p>
          <div
            v-else
            role="group"
            aria-label="Start time"
            class="grid max-h-44 grid-cols-4 gap-1.5 overflow-y-auto"
          >
            <button
              v-for="s in starts"
              :key="s.value"
              type="button"
              class="font-mono"
              :class="[chip, s.value === start ? on : off]"
              :aria-pressed="s.value === start"
              @click="start = s.value"
            >
              {{ s.label }}
            </button>
          </div>
        </section>
        <section
          v-if="durations.length"
          class="border-t border-default py-4"
        >
          <h3 class="mb-2 text-xs text-muted">
            For
          </h3>
          <div
            role="group"
            aria-label="Length"
            class="grid max-h-44 grid-cols-3 gap-1.5 overflow-y-auto"
          >
            <button
              v-for="d in durations"
              :key="d.value"
              type="button"
              class="h-14! flex-col gap-0.5"
              :class="[chip, d.value === duration ? on : off]"
              :aria-pressed="d.value === duration"
              :aria-label="`${d.label}, ${d.description}`"
              @click="duration = d.value"
            >
              <span class="font-medium">{{ d.short }}</span>
              <span
                class="font-mono text-xs"
                :class="d.value === duration ? 'text-inverted/65' : 'text-muted'"
              >until {{ d.until }}</span>
            </button>
          </div>
        </section>
      </template>
      <template #footer>
        <UButton
          size="xl"
          block
          @click="open = false"
        >
          Show seats
        </UButton>
      </template>
    </UDrawer>
  </div>
</template>
