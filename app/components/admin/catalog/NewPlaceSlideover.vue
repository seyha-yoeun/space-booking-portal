<script setup lang="ts">
/** "New place" (POST /admin/places). Hours, booking rules, areas and seats follow on the place's page. */
import type { CreatePlaceDto, PlaceDetailResponse } from '#shared/types/api'
import { api } from '~/api'
import type { PlaceFormValues } from './PlaceForm.vue'

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ created: [place: PlaceDetailResponse] }>()

const formId = useId()
const { busy, run } = useAction()

async function create(values: PlaceFormValues) {
  const dto: CreatePlaceDto = {
    name: values.name,
    type: values.type,
    address: values.address,
    timezone: values.timezone,
    isActive: values.isActive,
    ...(values.description ? { description: values.description } : {}),
    ...(values.lat !== undefined ? { lat: values.lat } : {}),
    ...(values.lng !== undefined ? { lng: values.lng } : {}),
  }
  const place = await run(() => api.admin.places.create(dto), {
    success: p => `${p.name} created`,
    description: 'Add its opening hours next: without them it’s closed every day.',
    error: 'Couldn’t create the place',
  })
  if (!place) return
  open.value = false
  emit('created', place)
}
</script>

<template>
  <USlideover
    v-model:open="open"
    title="New place"
    description="Opening hours, booking rules, areas and seats follow on the place’s page."
    :ui="{ content: 'max-w-[480px] bg-muted', body: 'p-5 sm:p-5' }"
  >
    <template #body>
      <AdminCatalogPlaceForm
        v-if="open"
        :id="formId"
        :disabled="busy"
        @submit="create"
      />
    </template>
    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="busy"
        @click="open = false"
      >
        Cancel
      </UButton>
      <UButton
        type="submit"
        :form="formId"
        :loading="busy"
      >
        Create place
      </UButton>
    </template>
  </USlideover>
</template>
