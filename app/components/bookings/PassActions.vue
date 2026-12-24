<script setup lang="ts">
/**
 * Extend · Change · Cancel as three equal outline buttons (board 4), with one
 * sentence underneath saying until when they work, or why they don't.
 * For a multi-seat pass, Cancel asks first whether it is for one seat or all.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import type { BookingScope } from '#shared/types/api'

const props = defineProps<{
  extend: boolean
  change: boolean
  cancel: boolean
  note: string | null
  /** This pass's seat (the booking in the URL) and every seat on it. */
  label: string
  labels: string[]
}>()

const emit = defineEmits<{ extend: [], change: [], cancel: [scope: BookingScope] }>()

const multi = computed(() => props.labels.length > 1)
const cancelItems = computed<DropdownMenuItem[]>(() => [
  { label: `Only ${props.label}`, onSelect: () => emit('cancel', 'booking') },
  { label: `All ${props.labels.length} seats · ${props.labels.join(', ')}`, onSelect: () => emit('cancel', 'group') },
])
</script>

<template>
  <div>
    <div class="grid grid-cols-3 gap-2">
      <UButton
        color="neutral"
        variant="outline"
        size="lg"
        icon="i-lucide-timer"
        block
        :disabled="!extend"
        @click="emit('extend')"
      >
        Extend
      </UButton>
      <UButton
        color="neutral"
        variant="outline"
        size="lg"
        block
        :disabled="!change"
        @click="emit('change')"
      >
        Change
      </UButton>
      <UDropdownMenu
        v-if="multi && cancel"
        :items="cancelItems"
        :content="{ align: 'end' }"
      >
        <UButton
          color="neutral"
          variant="outline"
          size="lg"
          block
        >
          Cancel
        </UButton>
      </UDropdownMenu>
      <UButton
        v-else
        color="neutral"
        variant="outline"
        size="lg"
        block
        :disabled="!cancel"
        @click="emit('cancel', 'booking')"
      >
        Cancel
      </UButton>
    </div>
    <p
      v-if="note"
      class="mt-2 text-xs leading-[18px] text-muted"
    >
      {{ note }}
    </p>
  </div>
</template>
