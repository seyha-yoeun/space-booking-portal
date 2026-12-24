<script lang="ts">
import { z } from 'zod'
import type { PlaceResponse, PlaceType } from '#shared/types/api'
import type { FormSubmitEvent } from '@nuxt/ui'

/**
 * Mirrors CreatePlaceDto / UpdatePlaceDto (space-booking-api src/places/dto):
 * name 1..150 and address 1..255 after trimming, description up to 2000,
 * lat -90..90, lng -180..180, a named IANA time zone (no raw offsets).
 */
const PLACE_TYPES = ['LIBRARY', 'CAFE', 'COWORKING', 'OTHER'] as const satisfies readonly PlaceType[]

function isIanaTimeZone(value: string): boolean {
  if (!/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(value)) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  }
  catch {
    return false
  }
}

const coordinate = (min: number, max: number, name: string) => z.string().trim()
  .refine(v => v === '' || (/^-?\d+(\.\d+)?$/.test(v) && Number(v) >= min && Number(v) <= max), `${name} must be a number from ${min} to ${max}`)
  .transform(v => (v === '' ? undefined : Number(v)))

export const placeSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(150, 'Use at most 150 characters'),
  type: z.enum(PLACE_TYPES, 'Choose a type'),
  address: z.string().trim().min(1, 'Enter an address').max(255, 'Use at most 255 characters'),
  description: z.string().trim().max(2000, 'Use at most 2000 characters'),
  lat: coordinate(-90, 90, 'Latitude'),
  lng: coordinate(-180, 180, 'Longitude'),
  timezone: z.string().trim().refine(isIanaTimeZone, 'Choose a time zone such as Asia/Phnom_Penh'),
  isActive: z.boolean(),
})

export type PlaceFormState = z.input<typeof placeSchema>
export type PlaceFormValues = z.output<typeof placeSchema>

export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Phnom_Penh'
}

export function placeFormState(place?: PlaceResponse | null): PlaceFormState {
  return {
    name: place?.name ?? '',
    type: place?.type ?? 'LIBRARY',
    address: place?.address ?? '',
    description: place?.description ?? '',
    lat: place?.lat == null ? '' : String(place.lat),
    lng: place?.lng == null ? '' : String(place.lng),
    timezone: place?.timezone ?? browserTimeZone(),
    isActive: place?.isActive ?? true,
  }
}
</script>

<script setup lang="ts">
/**
 * The place's own fields (name, type, address, description, location, time
 * zone, active), for the "New place" slide-over and the Details tab. Submit
 * it from outside with `<UButton type="submit" :form="id">`.
 */

const props = withDefaults(defineProps<{
  id: string
  /** Values to start from (and to reset to when they change). */
  place?: PlaceResponse | null
  disabled?: boolean
}>(), { place: null, disabled: false })

const emit = defineEmits<{ submit: [values: PlaceFormValues] }>()
const dirty = defineModel<boolean>('dirty', { default: false })

const state = reactive<PlaceFormState>(placeFormState(props.place))
const baseline = ref(JSON.stringify(state))

function reset() {
  Object.assign(state, placeFormState(props.place))
  baseline.value = JSON.stringify(state)
  dirty.value = false
}

watch(() => props.place, reset)
watch(state, () => (dirty.value = JSON.stringify(state) !== baseline.value), { deep: true })

const typeItems = PLACE_TYPES.map(value => ({ value, label: PLACE_TYPE[value].label, icon: PLACE_TYPE[value].icon }))

function onSubmit(e: FormSubmitEvent<PlaceFormValues>) {
  emit('submit', e.data)
}

defineExpose({ reset })
</script>

<template>
  <UForm
    :id="id"
    :schema="placeSchema"
    :state="state"
    :disabled="disabled"
    class="grid gap-5"
    @submit="onSubmit"
  >
    <UFormField
      label="Name"
      name="name"
      required
    >
      <UInput
        v-model="state.name"
        maxlength="150"
        placeholder="Daun Penh Central Library"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Type"
      name="type"
      required
    >
      <USelect
        v-model="state.type"
        :items="typeItems"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Address"
      name="address"
      required
    >
      <UInput
        v-model="state.address"
        maxlength="255"
        placeholder="Street 92, Wat Phnom, Daun Penh"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Description"
      name="description"
      hint="Optional"
      help="Shown to members on the place's page."
    >
      <UTextarea
        v-model="state.description"
        :rows="3"
        maxlength="2000"
        autoresize
        class="w-full"
      />
    </UFormField>

    <fieldset class="grid gap-x-3 gap-y-1.5 sm:grid-cols-2">
      <legend class="mb-1.5 text-[0.8125rem] font-medium text-highlighted">
        Location <span class="ml-1 text-xs font-normal text-muted">Optional</span>
      </legend>
      <UFormField
        label="Latitude"
        name="lat"
        :ui="{ label: 'text-xs font-normal text-muted' }"
      >
        <UInput
          v-model="state.lat"
          inputmode="decimal"
          placeholder="11.5636"
          class="w-full font-mono"
        />
      </UFormField>
      <UFormField
        label="Longitude"
        name="lng"
        :ui="{ label: 'text-xs font-normal text-muted' }"
      >
        <UInput
          v-model="state.lng"
          inputmode="decimal"
          placeholder="104.9282"
          class="w-full font-mono"
        />
      </UFormField>
    </fieldset>

    <UFormField
      label="Time zone"
      name="timezone"
      required
      help="Opening hours, closures and booking times are read in this zone."
    >
      <AdminCatalogTimezoneSelect v-model="state.timezone" />
    </UFormField>

    <UFormField
      name="isActive"
      :help="state.isActive
        ? 'Members can find and book it.'
        : 'Hidden from members. The API only lists active places, so this console reaches it from its link only.'"
    >
      <USwitch
        v-model="state.isActive"
        label="Active"
      />
    </UFormField>
  </UForm>
</template>
