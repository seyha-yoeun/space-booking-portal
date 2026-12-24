<script setup lang="ts">
/** "Date is Fri 4 Dec": a calendar in a popover. The Today view always has a day; other views may be "any". */
import { parseDate } from '@internationalized/date'
import type { DateValue } from '@internationalized/date'
import { dayLabel, todayKey } from './model'

const props = defineProps<{
  /** 'YYYY-MM-DD' (viewer-local day) or null for any day. */
  modelValue: string | null
  /** Whether "Any date" is offered (not on the Today view). */
  clearable: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string | null] }>()
const open = defineModel<boolean>('open', { default: false })

const today = todayKey()
const value = computed(() => (props.modelValue ? parseDate(props.modelValue) : undefined))
const display = computed(() => (props.modelValue ? dayLabel(props.modelValue) : 'any'))

function choose(key: string | null) {
  open.value = false
  emit('update:modelValue', key)
}

function onPick(v: unknown) {
  if (v && typeof v === 'object' && 'calendar' in v) choose((v as DateValue).toString())
}
</script>

<template>
  <UPopover
    v-model:open="open"
    :content="{ align: 'start', sideOffset: 6 }"
  >
    <ConsoleChip
      label="Date is"
      :value="display"
      :active="!!modelValue"
    />
    <template #content>
      <div class="p-2">
        <UCalendar
          :model-value="value"
          size="sm"
          color="neutral"
          :week-starts-on="1"
          @update:model-value="onPick"
        />
        <div class="mt-1 flex gap-1.5 border-t border-default pt-2">
          <UButton
            color="neutral"
            variant="outline"
            size="xs"
            @click="choose(today)"
          >
            Today
          </UButton>
          <UButton
            v-if="clearable && modelValue"
            color="neutral"
            variant="ghost"
            size="xs"
            @click="choose(null)"
          >
            Any date
          </UButton>
        </div>
      </div>
    </template>
  </UPopover>
</template>
