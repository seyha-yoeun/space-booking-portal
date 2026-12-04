<script setup lang="ts">
/**
 * A filter as a sentence: "Date is Fri 4 Dec", "Place is any". The root is a
 * <button>, so it works as the trigger of a UPopover / UDropdownMenu (which
 * attach aria-expanded to it). Clearing a filter belongs in its popover ("Any").
 */
defineProps<{
  label: string
  value?: string | null
  icon?: string
  /** Highlights a chip whose filter is narrowing the list. */
  active?: boolean
}>()
</script>

<template>
  <button
    type="button"
    class="inline-flex h-6 items-center gap-1.5 rounded-md border px-2 text-xs whitespace-nowrap transition-colors hover:bg-elevated"
    :class="active ? 'border-inverted/40 text-default' : 'border-accented text-toned'"
  >
    <UIcon
      v-if="icon"
      :name="icon"
      class="size-3.5"
    />
    <span>{{ label }}</span>
    <b
      v-if="value"
      class="font-medium text-highlighted"
    >{{ value }}</b>
  </button>
</template>
