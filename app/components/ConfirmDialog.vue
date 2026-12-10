<script setup lang="ts">
/**
 * Confirmation for consequential actions. Opened through `useConfirm()`;
 * resolves `true` on confirm, `false` on cancel or dismiss.
 * Optionally asks for a short reason (sent to the API as `reason`).
 */
const props = withDefaults(defineProps<{
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  /** Show an optional reason field; the dialog then resolves with `{ reason }`. */
  reason?: { label: string, placeholder?: string } | null
}>(), {
  description: undefined,
  confirmLabel: 'Confirm',
  cancelLabel: 'Cancel',
  destructive: false,
  reason: null,
})

const emit = defineEmits<{ close: [result: boolean | { reason: string }] }>()

const text = ref('')
function confirm() {
  emit('close', props.reason ? { reason: text.value.trim() } : true)
}
</script>

<template>
  <UModal
    :title="title"
    :description="description"
    :close="false"
    :ui="{ content: 'sm:max-w-md' }"
    @update:open="(open: boolean) => !open && emit('close', false)"
  >
    <template
      v-if="reason"
      #body
    >
      <UFormField
        :label="reason.label"
        hint="Optional"
      >
        <UTextarea
          v-model="text"
          :placeholder="reason.placeholder"
          :rows="2"
          :maxlength="500"
          autoresize
          class="w-full"
        />
      </UFormField>
    </template>
    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        @click="emit('close', false)"
      >
        {{ cancelLabel }}
      </UButton>
      <UButton
        :color="destructive ? 'error' : 'primary'"
        :variant="destructive ? 'outline' : 'solid'"
        autofocus
        @click="confirm"
      >
        {{ confirmLabel }}
      </UButton>
    </template>
  </UModal>
</template>
