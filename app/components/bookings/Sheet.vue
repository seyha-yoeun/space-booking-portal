<script setup lang="ts">
/** A dialog for the pass actions: a centred modal from 768 px, a bottom drawer on phones. */
defineProps<{ title: string, description?: string }>()
const open = defineModel<boolean>('open', { default: false })
const wide = useMediaQuery('(min-width: 768px)')
</script>

<template>
  <UModal
    v-if="wide"
    v-model:open="open"
    :title="title"
    :description="description"
    :ui="{ content: 'sm:max-w-md' }"
  >
    <template #body>
      <slot />
    </template>
    <template #footer>
      <slot name="footer" />
    </template>
  </UModal>
  <UDrawer
    v-else
    v-model:open="open"
    :title="title"
    :description="description"
    :ui="{ container: 'gap-5 px-5 pt-2 pb-[max(env(safe-area-inset-bottom),20px)]', title: 'text-base font-semibold tracking-[-0.01em]', description: 'text-[0.8125rem]', footer: 'grid grid-cols-2 gap-2' }"
  >
    <template #body>
      <slot />
    </template>
    <template #footer>
      <slot name="footer" />
    </template>
  </UDrawer>
</template>
