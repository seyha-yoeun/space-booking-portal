<script setup lang="ts">
/**
 * Extend: pick a later end from the times the place allows (extendOptions:
 * slot steps, within the longest booking and opening hours). Mirrors
 * ExtendBookingDto ({ endAt: ISO 8601 }) and ?scope=group for several seats.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import { z } from 'zod'
import type { BookingPolicy, BookingResponse, BookingScope } from '#shared/types/api'
import type { ExtendOption } from './-booking'

const props = defineProps<{
  booking: BookingResponse
  options: ExtendOption[]
  policy: BookingPolicy
  label: string
  labels: string[]
  busy: boolean
}>()

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ submit: [value: { endAt: string, scope: BookingScope }] }>()

const schema = z.object({
  endAt: z.iso.datetime({ offset: true, error: 'Choose a new end time' }),
  scope: z.enum(['booking', 'group']),
})
type Schema = z.output<typeof schema>

const state = reactive<{ endAt: string | undefined, scope: BookingScope }>({ endAt: undefined, scope: 'group' })
const formId = useId()

watch(open, (value) => {
  if (!value) return
  state.endAt = props.options[0]?.value
  state.scope = 'group'
})

const tz = computed(() => props.booking.seat.timezone)
const multi = computed(() => props.labels.length > 1)
const left = computed(() => props.policy.maxExtensions - props.booking.extensionCount)
const items = computed(() => props.options.map(o => ({ value: o.value, label: o.label, description: `+${fmtDuration(o.add)}` })))
const chosen = computed(() => props.options.find(o => o.value === state.endAt))

function onSubmit(event: FormSubmitEvent<Schema>) {
  emit('submit', { endAt: event.data.endAt, scope: multi.value ? event.data.scope : 'booking' })
}
</script>

<template>
  <BookingsSheet
    v-model:open="open"
    :title="`Extend ${multi && state.scope === 'group' ? labels.join(', ') : label}`"
    :description="`Now ${fmtRange(booking.startAt, booking.endAt, tz)} · ${left} extension${left === 1 ? '' : 's'} left`"
  >
    <UForm
      :id="formId"
      :schema="schema"
      :state="state"
      class="flex flex-col gap-5"
      @submit="onSubmit"
    >
      <UFormField
        name="endAt"
        label="New end time"
      >
        <URadioGroup
          v-model="state.endAt"
          :items="items"
          variant="card"
          orientation="horizontal"
          indicator="hidden"
          :ui="{
            fieldset: 'grid grid-cols-3 gap-2 sm:grid-cols-4',
            item: 'group justify-center p-0 py-2.5 text-center has-data-[state=checked]:border-inverted has-data-[state=checked]:bg-inverted',
            label: 'font-mono text-[0.9375rem] font-medium group-has-data-[state=checked]:text-inverted',
            description: 'text-xs group-has-data-[state=checked]:text-inverted/70',
          }"
        />
      </UFormField>
      <BookingsScopeField
        v-if="multi"
        v-model="state.scope"
        :label="label"
        :labels="labels"
      />
      <p class="text-[0.8125rem] text-muted">
        If someone has already booked the seat right after you, the extension can’t be made.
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
        Keep {{ fmtTime(booking.endAt, tz) }}
      </UButton>
      <UButton
        type="submit"
        :form="formId"
        size="lg"
        :loading="busy"
        :disabled="!chosen"
      >
        {{ chosen ? `Extend to ${chosen.label}` : 'Extend' }}
      </UButton>
    </template>
  </BookingsSheet>
</template>
