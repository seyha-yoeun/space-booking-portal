<script setup lang="ts">
/**
 * IANA time zone picker: every zone the browser knows, searchable, with its
 * current UTC offset. A stored zone the list lacks (e.g. "UTC") is kept as an option.
 */
const props = withDefaults(defineProps<{
  id?: string
  size?: 'sm' | 'md'
}>(), { id: undefined, size: 'md' })

const model = defineModel<string>({ required: true })

interface ZoneItem { value: string, label: string, offset: string }

function offsetLabel(tz: string, now: Date): string {
  const minutes = zoneOffsetMinutes(now, tz)
  const sign = minutes < 0 ? '−' : '+'
  const abs = Math.abs(minutes)
  const h = Math.floor(abs / 60)
  const m = abs % 60
  return `UTC${sign}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

const zones = computed<ZoneItem[]>(() => {
  const now = new Date()
  const names = new Set(Intl.supportedValuesOf('timeZone'))
  if (model.value) names.add(model.value)
  return [...names].sort().map(value => ({ value, label: value.replaceAll('_', ' '), offset: offsetLabel(value, now) }))
})
</script>

<template>
  <USelectMenu
    :id="props.id"
    v-model="model"
    :items="zones"
    value-key="value"
    label-key="label"
    :filter-fields="['label', 'value', 'offset']"
    :search-input="{ placeholder: 'Search time zones' }"
    :size="props.size"
    virtualize
    class="w-full"
  >
    <template #item-trailing="{ item }">
      <span class="font-mono text-xs text-muted">{{ item.offset }}</span>
    </template>
  </USelectMenu>
</template>
