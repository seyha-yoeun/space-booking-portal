<script setup lang="ts">
/**
 * One account settings section: a hairline, the title, one line of
 * explanation, then the content. `id` is the anchor (#profile, #alerts…).
 * `dense` is the staff console's size; `danger` marks the close-account zone.
 */
withDefaults(defineProps<{
  id: string
  title: string
  description?: string
  dense?: boolean
  danger?: boolean
}>(), { description: undefined, dense: false, danger: false })
</script>

<template>
  <section
    :id="id"
    class="border-t border-default"
    :class="dense ? 'scroll-mt-6 pt-5 pb-9' : 'scroll-mt-8 pt-6 pb-12'"
    :aria-labelledby="`${id}-title`"
  >
    <h2
      :id="`${id}-title`"
      :class="[
        dense ? 'text-sm font-semibold tracking-[-0.01em]' : 'text-title',
        danger ? 'text-error' : 'text-highlighted',
      ]"
    >
      {{ title }}
    </h2>
    <p
      v-if="description"
      class="text-muted"
      :class="dense ? 'mt-0.5 text-[0.8125rem]' : 'mt-1 text-sm'"
    >
      {{ description }}
    </p>
    <div :class="dense ? 'mt-4' : 'mt-6'">
      <slot />
    </div>
  </section>
</template>
