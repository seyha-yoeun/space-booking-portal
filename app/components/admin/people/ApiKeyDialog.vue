<script setup lang="ts">
/**
 * Shows a new API key once (after create or rotate), with copy and a warning.
 * It can only be closed with the explicit button, so the key isn't lost to a
 * stray click outside the dialog.
 */
const props = defineProps<{ clientName: string, apiKey: string | null, rotated?: boolean }>()
const open = defineModel<boolean>('open', { default: false })

const copied = ref(false)
const toast = useToast()
watch(() => props.apiKey, () => (copied.value = false))

async function copy() {
  if (!props.apiKey) return
  try {
    await navigator.clipboard.writeText(props.apiKey)
    copied.value = true
  }
  catch {
    toast.add({ title: 'Couldn’t copy', description: 'Select the key and copy it by hand.', color: 'error', icon: 'i-lucide-circle-alert' })
  }
}

function selectAll(e: Event) {
  (e.target as HTMLInputElement).select()
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="rotated ? `New key for ${clientName}` : `API key for ${clientName}`"
    description="Copy it into the partner system now."
    :dismissible="false"
    :close="false"
    :ui="{ content: 'sm:max-w-lg' }"
  >
    <template #body>
      <InlineAlert
        tone="missed"
        icon="i-lucide-triangle-alert"
        title="This is the only time the full key is shown"
      >
        We don’t keep a readable copy. If it’s lost, rotate the key and give the partner the new one.
        <template v-if="rotated">
          The previous key has already stopped working.
        </template>
      </InlineAlert>
      <div class="mt-4 flex items-center gap-2">
        <label
          for="api-key"
          class="sr-only"
        >API key</label>
        <input
          id="api-key"
          :value="apiKey ?? ''"
          readonly
          class="h-8 min-w-0 flex-1 rounded-md border border-accented bg-muted px-2.5 font-mono text-[12.5px] text-highlighted outline-none focus-visible:ring-1 focus-visible:ring-inverted"
          spellcheck="false"
          @focus="selectAll"
        >
        <UButton
          size="md"
          color="neutral"
          variant="outline"
          :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
          @click="copy"
        >
          {{ copied ? 'Copied' : 'Copy' }}
        </UButton>
      </div>
    </template>
    <template #footer>
      <UButton @click="open = false">
        I’ve stored the key
      </UButton>
    </template>
  </UModal>
</template>
