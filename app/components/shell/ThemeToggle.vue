<script setup lang="ts">
/**
 * Light / Dark / System as a small segmented radio group with a sliding
 * selection. Member app only: the staff console is always dark.
 * Arrow keys move the choice (one tab stop for the group).
 */
withDefaults(defineProps<{ labels?: boolean }>(), { labels: true })

const OPTIONS = [
  { value: 'light', label: 'Light', icon: 'i-lucide-sun' },
  { value: 'dark', label: 'Dark', icon: 'i-lucide-moon' },
  { value: 'system', label: 'System', icon: 'i-lucide-monitor' },
] as const
type Preference = typeof OPTIONS[number]['value']

const colorMode = useColorMode()
const index = computed(() => Math.max(0, OPTIONS.findIndex(o => o.value === colorMode.preference)))
const buttons = useTemplateRef<HTMLButtonElement[]>('buttons')

function select(value: Preference) {
  colorMode.preference = value
}

function onKey(event: KeyboardEvent) {
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
  if (!step) return
  event.preventDefault()
  const next = (index.value + step + OPTIONS.length) % OPTIONS.length
  select(OPTIONS[next]!.value)
  buttons.value?.[next]?.focus()
}
</script>

<template>
  <div
    role="radiogroup"
    aria-label="Theme"
    class="relative grid grid-cols-3 rounded-md bg-elevated p-0.5"
    @keydown="onKey"
  >
    <span
      class="absolute inset-y-0.5 left-0.5 w-[calc((100%-4px)/3)] rounded-[5px] bg-default ring-1 ring-control transition-transform duration-200 ease-standard"
      :style="{ transform: `translateX(${index * 100}%)` }"
      aria-hidden="true"
    />
    <button
      v-for="(option, i) in OPTIONS"
      ref="buttons"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="i === index"
      :aria-label="labels ? undefined : option.label"
      :title="labels ? undefined : option.label"
      :tabindex="i === index ? 0 : -1"
      class="relative inline-flex h-7 items-center justify-center gap-1.5 rounded-[5px] px-2 text-[0.8125rem] font-medium transition-colors duration-150 focus-visible:outline-offset-0"
      :class="i === index ? 'text-highlighted' : 'text-muted hover:text-default'"
      @click="select(option.value)"
    >
      <UIcon
        :name="option.icon"
        class="size-3.5 flex-none"
      />
      <span v-if="labels">{{ option.label }}</span>
    </button>
  </div>
</template>
