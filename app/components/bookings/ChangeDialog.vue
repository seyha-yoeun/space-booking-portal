<script setup lang="ts">
/**
 * Change the date and time of a booking that has not started: day, start
 * and length from the place's hours and policy (dayOptions, startOptions,
 * durationOptions), sent as ModifyBookingDto { startAt, endAt } (ISO 8601).
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import { z } from 'zod'
import type { BookingResponse, BookingScope, PlaceDetailResponse } from '#shared/types/api'
import { durationLong } from './-booking'

const props = defineProps<{
  booking: BookingResponse
  place: PlaceDetailResponse
  label: string
  labels: string[]
  busy: boolean
}>()

// Its own minute clock: the options move with the day, not with the pass's countdown.
const now = useNow(60_000)

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ submit: [value: { startAt: string, endAt: string, scope: BookingScope }] }>()

const schema = z.object({
  day: z.string().min(1, 'Choose a day'),
  startAt: z.iso.datetime({ offset: true, error: 'Choose a start time' }),
  minutes: z.number({ error: 'Choose how long' }).int().positive('Choose how long'),
  scope: z.enum(['booking', 'group']),
})
type Schema = z.output<typeof schema>

const state = reactive<{ day: string, startAt: string | undefined, minutes: number | undefined, scope: BookingScope }>({
  day: '', startAt: undefined, minutes: undefined, scope: 'group',
})
const formId = useId()

const tz = computed(() => props.place.timezone)
const multi = computed(() => props.labels.length > 1)
const currentMinutes = computed(() => minutesBetween(props.booking.startAt, props.booking.endAt))

const days = useStableComputed(() => dayOptions(props.place, now.value.getTime()))
const dayItems = computed(() => days.value.map(d => ({
  value: d.key,
  label: `${d.top === 'Today' || d.top === 'Tomorrow' ? d.top : `${d.top} ${d.bottom}`}${d.open ? '' : ` · ${d.reason ?? 'Closed'}`}`,
  disabled: !d.open,
})))
const starts = useStableComputed(() => (state.day ? startOptions(props.place, state.day, now.value.getTime()) : []))
const durations = computed(() => (state.startAt ? durationOptions(props.place, state.startAt) : []))

watch(open, (value) => {
  if (!value) return
  const key = localDateKey(props.booking.startAt, tz.value)
  state.day = days.value.find(d => d.key === key && d.open)?.key ?? days.value.find(d => d.open)?.key ?? ''
  state.startAt = props.booking.startAt
  state.minutes = currentMinutes.value
  state.scope = 'group'
})

// Keep the chosen start and length valid when the day or start changes.
watch(starts, (list) => {
  if (!list.some(s => s.value === state.startAt)) state.startAt = list[0]?.value
})
watch(durations, (list) => {
  if (list.some(d => d.value === state.minutes)) return
  const fit = [...list].reverse().find(d => d.value <= (state.minutes ?? 0))
  state.minutes = (fit ?? list[0])?.value
})

const endAt = computed(() =>
  state.startAt && state.minutes ? new Date(Date.parse(state.startAt) + state.minutes * MINUTE).toISOString() : null)
const unchanged = computed(() =>
  state.startAt !== undefined && Date.parse(state.startAt) === Date.parse(props.booking.startAt) && state.minutes === currentMinutes.value)
const summary = computed(() => (state.startAt && endAt.value
  ? { day: fmtDate(state.startAt, tz.value), start: state.startAt, end: endAt.value, length: durationLong(state.minutes ?? 0) }
  : null))

function onSubmit(event: FormSubmitEvent<Schema>) {
  const end = new Date(Date.parse(event.data.startAt) + event.data.minutes * MINUTE).toISOString()
  emit('submit', { startAt: new Date(event.data.startAt).toISOString(), endAt: end, scope: multi.value ? event.data.scope : 'booking' })
}
</script>

<template>
  <BookingsSheet
    v-model:open="open"
    :title="`Change ${multi && state.scope === 'group' ? labels.join(', ') : label}`"
    :description="`Now ${fmtDate(booking.startAt, tz)} · ${fmtRange(booking.startAt, booking.endAt, tz)}`"
  >
    <UForm
      :id="formId"
      :schema="schema"
      :state="state"
      class="flex flex-col gap-4"
      @submit="onSubmit"
    >
      <UFormField
        name="day"
        label="Day"
      >
        <USelect
          v-model="state.day"
          :items="dayItems"
          size="lg"
          class="w-full"
        />
      </UFormField>
      <div class="grid grid-cols-2 gap-3">
        <UFormField
          name="startAt"
          label="From"
        >
          <USelect
            v-model="state.startAt"
            :items="starts"
            size="lg"
            class="w-full font-mono"
            placeholder="No times left"
            :disabled="!starts.length"
          />
        </UFormField>
        <UFormField
          name="minutes"
          label="For"
        >
          <USelect
            v-model="state.minutes"
            :items="durations"
            size="lg"
            class="w-full"
            :disabled="!durations.length"
          />
        </UFormField>
      </div>
      <BookingsScopeField
        v-if="multi"
        v-model="state.scope"
        :label="label"
        :labels="labels"
      />
      <p
        v-if="summary"
        class="text-[0.8125rem] text-toned"
      >
        New time: <span class="text-highlighted">{{ summary.day }} · <TimeRange
          :start="summary.start"
          :end="summary.end"
          :timezone="tz"
        /> · {{ summary.length }}</span>
      </p>
      <p class="text-[0.8125rem] text-muted">
        The same seat is kept if it is free then. A check-in code you already have stops working.
      </p>
    </UForm>

    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        size="lg"
        :disabled="busy"
        @click="open = false"
      >
        Keep the time
      </UButton>
      <UButton
        type="submit"
        :form="formId"
        size="lg"
        :loading="busy"
        :disabled="!endAt || unchanged"
      >
        Change booking
      </UButton>
    </template>
  </BookingsSheet>
</template>
