<script setup lang="ts">
/**
 * The detail panel to the right of a console list (440 px). From 1280 px it sits
 * beside the list; below that it slides over. Header: breadcrumb (slot `crumb`),
 * optional copy-link, close.
 *
 *   <ConsolePanel :open="!!selectedId" :link="`/admin/bookings?id=${id}`" @close="selectedId = null">
 *     <template #crumb>Bookings / <span class="font-mono">4E7C2A19</span></template>
 *     …body…
 *   </ConsolePanel>
 */
const props = withDefaults(defineProps<{
  open: boolean
  /** Path to copy as a shareable link. */
  link?: string
  title?: string
}>(), { link: undefined, title: 'Details' })

const emit = defineEmits<{ close: [] }>()
const wide = useMediaQuery('(min-width: 1280px)')
const toast = useToast()

async function copyLink() {
  if (!props.link) return
  await navigator.clipboard.writeText(new URL(props.link, window.location.origin).toString())
  toast.add({ title: 'Link copied', icon: 'i-lucide-link', color: 'neutral' })
}

defineShortcuts({ escape: () => props.open && emit('close') })
</script>

<template>
  <aside
    v-if="wide && open"
    class="flex w-[440px] flex-none flex-col border-l border-default bg-muted"
    :aria-label="title"
  >
    <div class="flex h-12 flex-none items-center gap-2 border-b border-default px-4 text-xs text-muted">
      <div class="flex min-w-0 items-center gap-2 truncate">
        <slot name="crumb" />
      </div>
      <div class="ml-auto flex items-center gap-1 text-toned">
        <UButton
          v-if="link"
          color="neutral"
          variant="ghost"
          size="sm"
          icon="i-lucide-link"
          square
          aria-label="Copy link"
          @click="copyLink"
        />
        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          icon="i-lucide-x"
          square
          aria-label="Close"
          @click="emit('close')"
        />
      </div>
    </div>
    <div class="min-h-0 flex-1 overflow-y-auto">
      <slot />
    </div>
  </aside>

  <USlideover
    v-else-if="!wide"
    :open="open"
    side="right"
    :title="title"
    :ui="{
      content: 'max-w-[440px] bg-muted',
      header: 'h-12 min-h-12 py-0 pr-12',
      title: 'flex min-w-0 items-center gap-2 truncate text-xs font-normal text-muted',
      close: 'top-2.5 end-3',
      body: 'p-0 sm:p-0',
    }"
    @update:open="(v: boolean) => !v && emit('close')"
  >
    <template #title>
      <slot name="crumb">
        {{ title }}
      </slot>
    </template>
    <template
      v-if="link"
      #actions
    >
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        icon="i-lucide-link"
        square
        aria-label="Copy link"
        @click="copyLink"
      />
    </template>
    <template #body>
      <slot />
    </template>
  </USlideover>
</template>
