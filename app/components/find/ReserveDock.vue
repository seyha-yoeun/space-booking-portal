<script setup lang="ts">
/**
 * The ink dock carrying the selection and the one action:
 * "W2, W3 · Sat 5 Dec · 14:00–16:00 · 2 hours   Reserve 2 seats →".
 * Desktop adds the check-in window and the change/cancel cutoff.
 */
import { CHECKIN_EARLY_MINUTES } from '#shared/domain'
import { joinLabels } from './-format'

const props = defineProps<{
  labels: string[]
  startAt: string
  endAt: string
  timezone: string
  /** "Sat 5 Dec" */
  day: string
  /** "2 hours" */
  length: string
  checkinGraceMinutes: number
  modifyCutoffMinutes: number
  busy: boolean
}>()

defineEmits<{ reserve: [] }>()

const now = useNow(60_000)

const start = computed(() => new Date(props.startAt).getTime())
const checkInFrom = computed(() => new Date(start.value - CHECKIN_EARLY_MINUTES * MINUTE).toISOString())
const checkInTo = computed(() => new Date(start.value + props.checkinGraceMinutes * MINUTE).toISOString())
const checkInOpen = computed(() => now.value.toISOString() >= checkInFrom.value)
const cutoff = computed(() => new Date(start.value - props.modifyCutoffMinutes * MINUTE))
const cutoffPassed = computed(() => now.value >= cutoff.value)
const count = computed(() => props.labels.length)
</script>

<template>
  <MemberDock :show="labels.length > 0">
    <template #summary>
      <p class="truncate font-mono text-lg font-medium tracking-[-0.02em] md:text-xl">
        {{ joinLabels(labels) }}
      </p>
      <p class="mt-0.5 truncate text-xs text-(--sb-dock-text-2) md:text-[0.8125rem]">
        {{ day }} · <TimeRange
          :start="startAt"
          :end="endAt"
          :timezone="timezone"
        /><span class="hidden md:inline"> · {{ length }}</span>
      </p>
    </template>
    <template #facts>
      <span class="inline-flex items-center gap-2">
        <UIcon
          name="i-lucide-qr-code"
          class="size-3.5 flex-none"
        />
        <span v-if="checkInOpen">Check in now until <span class="font-mono">{{ fmtTime(checkInTo, timezone) }}</span> with your phone</span>
        <span v-else>Check in <TimeRange
          :start="checkInFrom"
          :end="checkInTo"
          :timezone="timezone"
        /> with your phone</span>
      </span>
      <span class="inline-flex items-center gap-2">
        <UIcon
          name="i-lucide-calendar"
          class="size-3.5 flex-none"
        />
        <span v-if="cutoffPassed">Starts soon, so it can’t be changed or cancelled</span>
        <span v-else>Free to change or cancel until <span class="font-mono">{{ fmtTime(cutoff, timezone) }}</span></span>
      </span>
    </template>
    <template #action>
      <UButton
        size="xl"
        class="bg-white text-ink hover:bg-white/90 active:bg-white/85 disabled:bg-white"
        trailing-icon="i-lucide-arrow-right"
        :loading="busy"
        @click="$emit('reserve')"
      >
        <span class="md:hidden">Reserve</span>
        <span class="hidden md:inline">Reserve {{ count }} {{ count === 1 ? 'seat' : 'seats' }}</span>
      </UButton>
    </template>
  </MemberDock>
</template>
