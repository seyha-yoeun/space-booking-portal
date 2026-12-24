<script setup lang="ts">
/**
 * A filter chip ("Place is any") whose popover is a searchable list. "Any"
 * clears the filter. With `remote`, the list is the caller's search result
 * (the search term is a v-model) instead of filtering locally.
 */
import type { CommandPaletteGroup, CommandPaletteItem } from '@nuxt/ui'

export interface FilterOption { value: string, label: string, icon?: string, suffix?: string }

const props = withDefaults(defineProps<{
  label: string
  /** Text of the current value; "any" when nothing is chosen. */
  display?: string | null
  modelValue?: string | null
  options: FilterOption[]
  placeholder?: string
  loading?: boolean
  remote?: boolean
  /** Shown when there is nothing to list (remote search before typing, no results). */
  emptyText?: string
}>(), { display: null, modelValue: null, placeholder: 'Search…', loading: false, remote: false, emptyText: 'Nothing found' })

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const open = defineModel<boolean>('open', { default: false })
const term = defineModel<string>('searchTerm', { default: '' })

function choose(value: string | null) {
  open.value = false
  term.value = ''
  emit('update:modelValue', value)
}

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => [
  {
    id: 'any',
    ignoreFilter: true,
    items: props.modelValue && !term.value ? [{ label: 'Any', icon: 'i-lucide-x', onSelect: () => choose(null) }] : [],
  },
  {
    id: 'options',
    ignoreFilter: props.remote,
    items: props.options.map(o => ({
      label: o.label,
      icon: o.icon,
      suffix: o.suffix,
      active: o.value === props.modelValue,
      class: o.value === props.modelValue ? 'font-medium text-highlighted' : undefined,
      onSelect: () => choose(o.value),
    })),
  },
])
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'start', sideOffset: 6 }"
  >
    <ConsoleChip
      :label="label"
      :value="display ?? 'any'"
      :active="!!modelValue"
    />
    <template #content>
      <UCommandPalette
        v-model:search-term="term"
        :groups="groups"
        :placeholder="placeholder"
        :loading="loading"
        :fuse="{ resultLimit: 50 }"
        class="h-auto max-h-80 w-72"
        size="sm"
      >
        <template #empty>
          {{ emptyText }}
        </template>
      </UCommandPalette>
    </template>
  </UPopover>
</template>
