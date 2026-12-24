<script setup lang="ts">
/** The bar under an editor: what saving does, and Discard / Save. Stays in view at the bottom of the scroll area. */
withDefaults(defineProps<{
  dirty: boolean
  busy?: boolean
  /** Form id the Save button submits. */
  form: string
  saveLabel?: string
  /** One quiet line about what saving does. */
  note?: string
}>(), { busy: false, saveLabel: 'Save changes', note: undefined })

defineEmits<{ discard: [] }>()
</script>

<template>
  <div class="sticky bottom-0 z-[2] flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-default bg-default px-4 py-2.5 sm:px-6">
    <p
      class="mr-auto flex min-w-0 items-center gap-2 text-xs"
      :class="dirty ? 'text-default' : 'text-muted'"
      aria-live="polite"
    >
      <span
        class="size-1.5 flex-none rounded-full"
        :class="dirty ? 'bg-inverted' : 'bg-accented'"
        aria-hidden="true"
      />
      <span>{{ dirty ? 'Unsaved changes' : 'No unsaved changes' }}</span>
      <span
        v-if="note"
        class="hidden text-muted md:inline"
      >· {{ note }}</span>
    </p>
    <div class="flex gap-2">
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="!dirty || busy"
        @click="$emit('discard')"
      >
        Discard
      </UButton>
      <UButton
        type="submit"
        :form="form"
        :loading="busy"
        :disabled="!dirty"
      >
        {{ saveLabel }}
      </UButton>
    </div>
  </div>
</template>
