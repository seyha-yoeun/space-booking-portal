<script setup lang="ts">
/** "Add seat" (POST /admin/places/:placeId/seats). A label already used in the place is refused (409). */
import type { AreaResponse, CreateSeatDto, SeatResponse } from '#shared/types/api'
import { api } from '~/api'
import type { SeatFormValues } from './SeatForm.vue'

const props = defineProps<{
  placeId: string
  areas: AreaResponse[]
  /** Area to add to; null = no area. */
  areaId: string | null
}>()

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ created: [seat: SeatResponse] }>()

const formId = useId()
const form = useTemplateRef<{ reset: () => void, labelError: (m: string) => void }>('form')
const { busy, run } = useAction()
const areaName = computed(() => props.areas.find(a => a.id === props.areaId)?.name ?? null)

async function create(values: SeatFormValues) {
  const dto: CreateSeatDto = { label: values.label, features: values.features, ...(values.areaId ? { areaId: values.areaId } : {}) }
  let conflict: string | null = null
  const seat = await run(async () => {
    try {
      return await api.admin.seats.create(props.placeId, dto)
    }
    catch (e) {
      if (isApiError(e) && e.statusCode === 409) conflict = e.message
      throw e
    }
  }, { success: s => `Seat ${s.label} added`, error: 'Couldn’t add the seat' })
  if (seat) {
    open.value = false
    emit('created', seat)
  }
  else if (conflict) form.value?.labelError(conflict)
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Add seat"
    :description="areaName ? `New seat in ${areaName}. It starts active and bookable.` : 'New seat. It starts active and bookable.'"
    :ui="{ content: 'sm:max-w-lg' }"
  >
    <template #body>
      <AdminCatalogSeatForm
        v-if="open"
        :id="formId"
        ref="form"
        :areas="areas"
        :area-id="areaId"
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
        Add seat
      </UButton>
    </template>
  </UModal>
</template>
