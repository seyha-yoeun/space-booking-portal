<script setup lang="ts">
/** The place's own fields, saved with PATCH /admin/places/:id (only what changed; cleared fields are sent as null). */
import type { PlaceDetailResponse, UpdatePlaceDto } from '#shared/types/api'
import { api } from '~/api'
import type { PlaceFormValues } from './PlaceForm.vue'

const props = defineProps<{ place: PlaceDetailResponse }>()
const emit = defineEmits<{ saved: [place: PlaceDetailResponse] }>()
const dirty = defineModel<boolean>('dirty', { default: false })

const formId = useId()
const form = useTemplateRef<{ reset: () => void }>('form')
const confirm = useConfirm()
const { busy, run } = useAction()

function diff(p: PlaceDetailResponse, v: PlaceFormValues): UpdatePlaceDto {
  const dto: UpdatePlaceDto = {}
  if (v.name !== p.name) dto.name = v.name
  if (v.type !== p.type) dto.type = v.type
  if (v.address !== p.address) dto.address = v.address
  if ((v.description || null) !== p.description) dto.description = v.description || null
  if ((v.lat ?? null) !== p.lat) dto.lat = v.lat ?? null
  if ((v.lng ?? null) !== p.lng) dto.lng = v.lng ?? null
  if (v.timezone !== p.timezone) dto.timezone = v.timezone
  if (v.isActive !== p.isActive) dto.isActive = v.isActive
  return dto
}

async function submit(values: PlaceFormValues) {
  const dto = diff(props.place, values)
  if (!Object.keys(dto).length) {
    form.value?.reset()
    return
  }
  if (dto.isActive === false) {
    const ok = await confirm({
      title: `Deactivate ${props.place.name}?`,
      description: 'Members can no longer see or book it. All its reserved bookings are cancelled and those members are alerted; checked-in members keep their seats.',
      confirmLabel: 'Save and deactivate',
      cancelLabel: 'Keep editing',
      destructive: true,
    })
    if (!ok) return
  }
  else if (dto.timezone) {
    const ok = await confirm({
      title: `Move ${props.place.name} to ${dto.timezone}?`,
      description: 'Opening hours, closures and the booking grid are read in the new time zone from now on. Existing bookings keep their exact times, so some may then fall outside the hours.',
      confirmLabel: 'Change time zone',
      cancelLabel: 'Keep editing',
    })
    if (!ok) return
  }
  const place = await run(() => api.admin.places.update(props.place.id, dto), { success: 'Details saved', error: 'Couldn’t save the details' })
  if (place) emit('saved', place)
}
</script>

<template>
  <div class="flex min-h-full flex-col">
    <div class="mx-auto w-full max-w-2xl flex-1 px-4 pt-5 pb-10 sm:px-6">
      <AdminCatalogPlaceForm
        :id="formId"
        ref="form"
        v-model:dirty="dirty"
        :place="place"
        :disabled="busy"
        @submit="submit"
      />
      <PropertyList class="mt-8 border-t border-default pt-4">
        <PropertyRow label="Added">
          {{ fmtStamp(place.createdAt) }}
        </PropertyRow>
        <PropertyRow label="Last changed">
          {{ fmtStamp(place.updatedAt) }}
        </PropertyRow>
        <PropertyRow label="Place id">
          <span class="font-mono text-[12.5px] break-all">{{ place.id }}</span>
        </PropertyRow>
      </PropertyList>
    </div>
    <AdminCatalogSaveBar
      :dirty="dirty"
      :busy="busy"
      :form="formId"
      save-label="Save details"
      @discard="form?.reset()"
    />
  </div>
</template>
