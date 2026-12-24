<script lang="ts">
import type { Closure, OpeningHour, PlaceDetailResponse, UpdatePlaceDto } from '#shared/types/api'
import { z } from 'zod'
import { Time } from '@internationalized/date'
import type { FormSubmitEvent } from '@nuxt/ui'
import { WEEKDAYS } from '#shared/domain'
import { api } from '~/api'

/**
 * Mirrors OpeningHourDto and ClosureDto (src/places/dto): times HH:mm; same
 * day open < close, overnight (closes next day) close <= open, so 00:00–00:00
 * overnight is open 24 hours; closures are real dates, unique, reason up to 255.
 */
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

export interface DayState { weekday: number, open: boolean, openTime: string, closeTime: string, closesNextDay: boolean }
export interface ClosureState { id: string, date: string, reason: string }

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

export const hoursSchema = z.object({
  days: z.array(z.object({
    weekday: z.number().int().min(0).max(6),
    open: z.boolean(),
    openTime: z.string(),
    closeTime: z.string(),
    closesNextDay: z.boolean(),
  })).superRefine((days, ctx) => {
    days.forEach((d, i) => {
      if (!d.open) return
      if (!TIME.test(d.openTime)) ctx.addIssue({ code: 'custom', path: [i, 'openTime'], message: 'Enter an opening time' })
      if (!TIME.test(d.closeTime)) ctx.addIssue({ code: 'custom', path: [i, 'closeTime'], message: 'Enter a closing time' })
      else if (TIME.test(d.openTime) && (d.closesNextDay ? d.closeTime > d.openTime : d.closeTime <= d.openTime)) {
        ctx.addIssue({
          code: 'custom',
          path: [i, 'closeTime'],
          message: d.closesNextDay ? 'Closing the next day must be at or before the opening time' : 'Close after opening, or tick “Closes next day”',
        })
      }
    })
  }),
  closures: z.array(z.object({
    id: z.string(),
    date: z.string().refine(isCalendarDate, 'Choose a date'),
    reason: z.string().trim().max(255, 'Use at most 255 characters'),
  })).max(366, 'At most 366 closures').superRefine((list, ctx) => {
    const seen = new Set<string>()
    list.forEach((c, i) => {
      if (seen.has(c.date)) ctx.addIssue({ code: 'custom', path: [i, 'date'], message: 'This date is already listed' })
      seen.add(c.date)
    })
  }),
})

/** Monday first, as people read a week; weekday numbers stay the API's (0 = Sunday). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export function daysFrom(hours: OpeningHour[]): DayState[] {
  return WEEK_ORDER.map((weekday) => {
    const h = hours.find(x => x.weekday === weekday)
    return h
      ? { weekday, open: true, openTime: h.openTime.slice(0, 5), closeTime: h.closeTime.slice(0, 5), closesNextDay: h.closesNextDay }
      : { weekday, open: false, openTime: '09:00', closeTime: '17:00', closesNextDay: false }
  })
}

export function hoursFrom(days: DayState[]): OpeningHour[] {
  return days.filter(d => d.open)
    .map(d => ({ weekday: d.weekday, openTime: d.openTime, closeTime: d.closeTime, closesNextDay: d.closesNextDay }))
    .sort((a, b) => a.weekday - b.weekday)
}

export function closuresFrom(list: ClosureState[]): Closure[] {
  return list.map(c => ({ date: c.date, reason: c.reason.trim() || null })).sort((a, b) => a.date.localeCompare(b.date))
}
</script>

<script setup lang="ts">
/**
 * Weekly opening hours and closures of a place, saved together with
 * PATCH /admin/places/:id. Both lists REPLACE what is stored, and the API then
 * cancels reserved bookings that no longer fit, so saving confirms first.
 */

const props = defineProps<{ place: PlaceDetailResponse }>()
const emit = defineEmits<{ saved: [place: PlaceDetailResponse] }>()
const dirty = defineModel<boolean>('dirty', { default: false })

const formId = useId()
const confirm = useConfirm()
const { busy, run } = useAction()

let nextId = 0
const toClosureState = (c: Closure): ClosureState => ({ id: `c${++nextId}`, date: c.date, reason: c.reason ?? '' })

const state = reactive({ days: daysFrom(props.place.openingHours), closures: props.place.closures.map(toClosureState) })
const savedHours = computed(() => JSON.stringify(hoursFrom(daysFrom(props.place.openingHours))))
const savedClosures = computed(() => JSON.stringify(closuresFrom(props.place.closures.map(toClosureState))))
const hoursChanged = computed(() => JSON.stringify(hoursFrom(state.days)) !== savedHours.value)
const closuresChanged = computed(() => JSON.stringify(closuresFrom(state.closures)) !== savedClosures.value)
watchEffect(() => (dirty.value = hoursChanged.value || closuresChanged.value))

function reset() {
  state.days = daysFrom(props.place.openingHours)
  state.closures = props.place.closures.map(toClosureState)
}
watch(() => props.place, reset)

const toTime = (v: string) => (TIME.test(v) ? new Time(Number(v.slice(0, 2)), Number(v.slice(3, 5))) : undefined)
const fromTime = (v: unknown) => (v instanceof Time ? `${String(v.hour).padStart(2, '0')}:${String(v.minute).padStart(2, '0')}` : '')

function lengthText(d: DayState): string {
  if (!TIME.test(d.openTime) || !TIME.test(d.closeTime)) return ''
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
  let span = minutes(d.closeTime) - minutes(d.openTime)
  if (d.closesNextDay) span += 24 * 60
  if (span <= 0 || span > 24 * 60) return ''
  return span === 24 * 60 ? 'Open 24 hours' : fmtDuration(span)
}

const today = computed(() => localDateKey(new Date(), props.place.timezone))
const newClosure = reactive({ date: '', reason: '' })
const newClosureError = ref<string | null>(null)

function addClosure() {
  const date = newClosure.date
  if (!isCalendarDate(date)) newClosureError.value = 'Choose a date'
  else if (date < today.value) newClosureError.value = 'Choose today or a later date'
  else if (state.closures.some(c => c.date === date)) newClosureError.value = 'This date is already listed'
  else if (newClosure.reason.trim().length > 255) newClosureError.value = 'Use at most 255 characters for the reason'
  else {
    state.closures = [...state.closures, { id: `c${++nextId}`, date, reason: newClosure.reason }].sort((a, b) => a.date.localeCompare(b.date))
    Object.assign(newClosure, { date: '', reason: '' })
    newClosureError.value = null
  }
}

function removeClosure(id: string) {
  state.closures = state.closures.filter(c => c.id !== id)
}

/** "Tue 29 Dec 2026" for a local date key (no timezone shift: the key is already the place's date). */
const closureDay = (key: string) => fmtDate(`${key}T12:00:00Z`, 'UTC', 'long').replaceAll(',', '')

async function submit(e: FormSubmitEvent<z.output<typeof hoursSchema>>) {
  const dto: UpdatePlaceDto = {}
  if (hoursChanged.value) dto.openingHours = hoursFrom(e.data.days)
  if (closuresChanged.value) dto.closures = closuresFrom(e.data.closures)
  if (!Object.keys(dto).length) return
  if (props.place.isActive) {
    const ok = await confirm({
      title: dto.openingHours ? 'Save the new opening hours?' : 'Save the closures?',
      description: 'Reserved bookings that fall outside the opening hours or on a closed day are cancelled when you save, and those members get a cancellation alert. Checked-in bookings stay.',
      confirmLabel: 'Save and cancel what no longer fits',
      cancelLabel: 'Keep editing',
    })
    if (!ok) return
  }
  const place = await run(() => api.admin.places.update(props.place.id, dto), {
    success: dto.openingHours ? 'Opening hours saved' : 'Closures saved',
    error: 'Couldn’t save the hours',
  })
  if (place) emit('saved', place)
}
</script>

<template>
  <UForm
    :id="formId"
    :schema="hoursSchema"
    :state="state"
    :disabled="busy"
    class="flex min-h-full flex-col"
    @submit="submit"
  >
    <div class="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-10 sm:px-6">
      <InlineAlert
        tone="ended"
        icon="i-lucide-info"
        title="Saving cancels bookings that no longer fit"
      >
        Hours and closures replace what is stored. Reserved bookings outside the new hours or on a closed day
        are cancelled, and members are alerted. Times are in the place’s time zone,
        <span class="font-mono text-default">{{ place.timezone }}</span>.
      </InlineAlert>

      <section class="mt-6">
        <h2 class="font-semibold text-highlighted">
          Opening hours
        </h2>
        <p class="mt-0.5 text-xs text-muted">
          Days that are off are closed. Members can only book inside these hours.
        </p>
        <ul class="mt-3 divide-y divide-default border-y border-default">
          <li
            v-for="(day, i) in state.days"
            :key="day.weekday"
            class="grid grid-cols-[88px_minmax(0,1fr)] items-start gap-x-3 gap-y-2 py-2.5 sm:grid-cols-[104px_96px_minmax(0,1fr)]"
          >
            <span
              class="flex h-8 items-center font-medium"
              :class="day.open ? 'text-highlighted' : 'text-toned'"
            >{{ WEEKDAYS[day.weekday] }}</span>
            <div class="flex h-8 items-center">
              <USwitch
                v-model="day.open"
                size="sm"
                :label="day.open ? 'Open' : 'Closed'"
                :aria-label="`${WEEKDAYS[day.weekday]}: open`"
              />
            </div>
            <div
              v-if="day.open"
              class="col-span-2 flex flex-wrap items-start gap-x-3 gap-y-2 sm:col-span-1"
            >
              <div class="flex items-start gap-1.5">
                <UFormField
                  :name="`days.${i}.openTime`"
                  :ui="{ error: 'mt-1 max-w-48' }"
                >
                  <UInputTime
                    :model-value="toTime(day.openTime)"
                    :hour-cycle="24"
                    size="md"
                    class="w-[84px] font-mono"
                    :aria-label="`${WEEKDAYS[day.weekday]} opens at`"
                    @update:model-value="v => (day.openTime = fromTime(v))"
                  />
                </UFormField>
                <span
                  class="flex h-8 items-center text-muted"
                  aria-hidden="true"
                >–</span>
                <UFormField
                  :name="`days.${i}.closeTime`"
                  :ui="{ error: 'mt-1 max-w-56' }"
                >
                  <UInputTime
                    :model-value="toTime(day.closeTime)"
                    :hour-cycle="24"
                    size="md"
                    class="w-[84px] font-mono"
                    :aria-label="`${WEEKDAYS[day.weekday]} closes at`"
                    @update:model-value="v => (day.closeTime = fromTime(v))"
                  />
                </UFormField>
              </div>
              <div class="flex h-8 items-center gap-3">
                <UCheckbox
                  v-model="day.closesNextDay"
                  label="Closes next day"
                  size="sm"
                />
                <span class="num text-xs text-muted">{{ lengthText(day) }}</span>
              </div>
            </div>
            <span
              v-else
              class="col-span-2 hidden h-8 items-center text-xs text-muted sm:col-span-1 sm:flex"
            >Closed all day</span>
          </li>
        </ul>
      </section>

      <section class="mt-8">
        <h2 class="font-semibold text-highlighted">
          Closures
        </h2>
        <p class="mt-0.5 text-xs text-muted">
          Whole days the place is closed, such as holidays. Only today and later dates are shown.
        </p>
        <ul
          v-if="state.closures.length"
          class="mt-3 divide-y divide-default border-y border-default"
        >
          <li
            v-for="(c, i) in state.closures"
            :key="c.id"
            class="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_28px] items-start gap-3 py-2"
          >
            <UFormField
              :name="`closures.${i}.date`"
              :ui="{ error: 'mt-1' }"
            >
              <span class="flex h-8 items-center font-mono text-[12.5px] text-highlighted">{{ closureDay(c.date) }}</span>
            </UFormField>
            <UFormField
              :name="`closures.${i}.reason`"
              :ui="{ error: 'mt-1' }"
            >
              <UInput
                v-model="c.reason"
                maxlength="255"
                placeholder="Reason (optional)"
                :aria-label="`Reason for closing on ${closureDay(c.date)}`"
                class="w-full"
              />
            </UFormField>
            <UButton
              color="neutral"
              variant="ghost"
              size="md"
              icon="i-lucide-x"
              square
              :aria-label="`Remove the closure on ${closureDay(c.date)}`"
              @click="removeClosure(c.id)"
            />
          </li>
        </ul>
        <p
          v-else
          class="mt-3 border-y border-default py-3 text-xs text-muted"
        >
          No closures from today on.
        </p>

        <div class="mt-3 flex flex-wrap items-start gap-2">
          <UInput
            v-model="newClosure.date"
            type="date"
            :min="today"
            aria-label="Closure date"
            class="w-40 font-mono [color-scheme:dark]"
            @keydown.enter.prevent="addClosure"
          />
          <UInput
            v-model="newClosure.reason"
            maxlength="255"
            placeholder="Reason, e.g. Public holiday"
            aria-label="Closure reason"
            class="min-w-0 flex-1 basis-48"
            @keydown.enter.prevent="addClosure"
          />
          <UButton
            color="neutral"
            variant="outline"
            icon="i-lucide-plus"
            @click="addClosure"
          >
            Add closure
          </UButton>
        </div>
        <p
          v-if="newClosureError"
          class="mt-1.5 text-xs text-error"
          role="alert"
        >
          {{ newClosureError }}
        </p>
      </section>
    </div>

    <AdminCatalogSaveBar
      :dirty="dirty"
      :busy="busy"
      :form="formId"
      save-label="Save hours"
      note="Replaces all hours and closures"
      @discard="reset"
    />
  </UForm>
</template>
