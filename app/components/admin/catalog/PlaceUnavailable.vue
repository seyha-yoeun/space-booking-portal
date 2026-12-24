<script setup lang="ts">
/**
 * GET /places/:id answered 404: the place is inactive or deleted (the API
 * reads active places only). Activating (PATCH isActive) is the one way back
 * in; it answers 404 too when the place was deleted.
 */
import type { PlaceDetailResponse } from '#shared/types/api'
import { api } from '~/api'

const props = defineProps<{ placeId: string }>()
const emit = defineEmits<{ activated: [place: PlaceDetailResponse] }>()

const confirm = useConfirm()
const { busy, run } = useAction()

async function activate() {
  const ok = await confirm({
    title: 'Activate this place?',
    description: 'Members can find it and book its seats right away, inside its opening hours. If it was deleted, nothing changes.',
    confirmLabel: 'Activate place',
    cancelLabel: 'Not now',
  })
  if (!ok) return
  const place = await run(() => api.admin.places.update(props.placeId, { isActive: true }), {
    success: p => `${p.name} is active`,
    error: 'Couldn’t activate this place',
  })
  if (place) emit('activated', place)
}
</script>

<template>
  <EmptyState
    icon="i-lucide-eye-off"
    title="This place is inactive or was deleted"
    description="The API only reads active places, so the console can’t show an inactive one. Activate it to manage its seats, hours and rules again."
  >
    <UButton
      icon="i-lucide-eye"
      :loading="busy"
      @click="activate"
    >
      Activate place
    </UButton>
    <UButton
      color="neutral"
      variant="outline"
      to="/admin/places"
    >
      Back to places
    </UButton>
  </EmptyState>
</template>
