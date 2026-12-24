<script setup lang="ts">
/** For a pass with several seats: apply the change to this seat only, or to every seat (`?scope=group`). */
import type { BookingScope } from '#shared/types/api'

const props = defineProps<{ label: string, labels: string[] }>()
const scope = defineModel<BookingScope>({ default: 'group' })

const items = computed(() => [
  { value: 'group', label: `All ${props.labels.length} seats`, description: props.labels.join(', ') },
  { value: 'booking', label: `Only ${props.label}`, description: 'The other seats stay as they are' },
])
</script>

<template>
  <URadioGroup
    v-model="scope"
    legend="Seats"
    :items="items"
    variant="card"
    orientation="horizontal"
    size="md"
    :ui="{ fieldset: 'grid grid-cols-2 gap-2', item: 'p-3', legend: 'mb-2 text-[0.8125rem] font-medium text-highlighted', description: 'text-xs' }"
  />
</template>
