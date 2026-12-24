<script lang="ts">
import { z } from 'zod'
import type { AreaResponse, SeatFeatures, SeatResponse } from '#shared/types/api'
import { featureRowsSchema, toFeatureRows } from './FeatureEditor.vue'
import type { Form, FormSubmitEvent } from '@nuxt/ui'

/** Mirrors CreateSeatDto / UpdateSeatDto: label trimmed, 1..30 characters, no control characters. */
const NO_AREA = 'none'
const NO_CONTROL_CHARS = /^\P{Cc}*$/u

export const seatSchema = z.object({
  label: z.string().trim().min(1, 'Enter a label').max(30, 'Use at most 30 characters').regex(NO_CONTROL_CHARS, 'Remove line breaks and other control characters'),
  areaId: z.string().transform(v => (v === NO_AREA ? null : v)),
  features: featureRowsSchema,
})

export type SeatFormState = z.input<typeof seatSchema>
export interface SeatFormValues { label: string, areaId: string | null, features: SeatFeatures }

export function seatFormState(seat: SeatResponse | null, areaId: string | null): SeatFormState {
  return { label: seat?.label ?? '', areaId: (seat ? seat.areaId : areaId) ?? NO_AREA, features: toFeatureRows(seat?.features) }
}

export function areaItems(areas: AreaResponse[], currentAreaId: string | null) {
  const items = areas.map(a => ({ value: a.id, label: a.name }))
  if (currentAreaId && !areas.some(a => a.id === currentAreaId)) items.push({ value: currentAreaId, label: 'Inactive area' })
  return [...items, { value: NO_AREA, label: 'No area' }]
}
</script>

<script setup lang="ts">
/**
 * Label, area and features of a seat, for "Add seat" and the seat panel.
 * Submit from outside with `<UButton type="submit" :form="id">`; a 409
 * ("label already exists") is shown on the label with `labelError()`.
 */

const props = withDefaults(defineProps<{
  id: string
  areas: AreaResponse[]
  seat?: SeatResponse | null
  /** Area for a new seat. */
  areaId?: string | null
  disabled?: boolean
  compact?: boolean
}>(), { seat: null, areaId: null, disabled: false, compact: false })

const emit = defineEmits<{ submit: [values: SeatFormValues] }>()
const dirty = defineModel<boolean>('dirty', { default: false })

const form = useTemplateRef<Form<typeof seatSchema>>('form')
const state = reactive<SeatFormState>(seatFormState(props.seat, props.areaId))
const baseline = ref(JSON.stringify(state))
const snapshot = () => JSON.stringify({ ...state, features: state.features.map(({ id: _id, ...r }) => r) })

function reset() {
  Object.assign(state, seatFormState(props.seat, props.areaId))
  baseline.value = snapshot()
  dirty.value = false
}
reset()

watch(() => [props.seat, props.areaId], reset)
watch(state, () => (dirty.value = snapshot() !== baseline.value), { deep: true })

const items = computed(() => areaItems(props.areas, props.seat?.areaId ?? null))

function onSubmit(e: FormSubmitEvent<z.output<typeof seatSchema>>) {
  emit('submit', e.data)
}

function labelError(message: string) {
  form.value?.setErrors([{ name: 'label', message }], 'label')
}

defineExpose({ reset, labelError })
</script>

<template>
  <UForm
    :id="id"
    ref="form"
    :schema="seatSchema"
    :state="state"
    :disabled="disabled"
    class="grid gap-4"
    @submit="onSubmit"
  >
    <div
      class="grid gap-4"
      :class="compact ? 'grid-cols-[96px_minmax(0,1fr)]' : 'sm:grid-cols-[120px_minmax(0,1fr)]'"
    >
      <UFormField
        label="Label"
        name="label"
        required
      >
        <UInput
          v-model="state.label"
          maxlength="30"
          placeholder="W7"
          class="w-full font-mono"
          autocomplete="off"
        />
      </UFormField>
      <UFormField
        label="Area"
        name="areaId"
      >
        <USelect
          v-model="state.areaId"
          :items="items"
          class="w-full"
        />
      </UFormField>
    </div>
    <UFormField
      label="Features"
      description="Shown on members’ plan and used by their filters."
      :ui="{ description: 'mt-0.5 mb-2 text-xs' }"
    >
      <AdminCatalogFeatureEditor
        v-model="state.features"
        name="features"
        :disabled="disabled"
      />
    </UFormField>
  </UForm>
</template>
