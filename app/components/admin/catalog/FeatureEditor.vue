<script lang="ts">
import { z } from 'zod'
import type { SeatFeatures } from '#shared/types/api'
import type { DropdownMenuItem } from '@nuxt/ui'

/**
 * Seat `features` as editable rows. Mirrors IsSeatFeatures
 * (src/seats/dto/create-seat.dto.ts): a flat object, at most 20 keys, keys
 * 1..30 characters, values boolean, finite number or text up to 50 characters.
 */
export type FeatureKind = 'boolean' | 'number' | 'text'
export interface FeatureRow { id: string, key: string, kind: FeatureKind, value: string | boolean }

const KNOWN: { key: string, kind: FeatureKind, label: string, icon: string, placeholder?: string }[] = [
  { key: 'power', kind: 'boolean', label: 'Power outlet', icon: 'i-lucide-zap' },
  { key: 'window', kind: 'boolean', label: 'By a window', icon: 'i-lucide-sun' },
  { key: 'lamp', kind: 'boolean', label: 'Desk lamp', icon: 'i-lucide-lamp-desk' },
  { key: 'monitor', kind: 'boolean', label: 'Monitor', icon: 'i-lucide-monitor' },
  { key: 'desk', kind: 'text', label: 'Desk', icon: 'i-lucide-ruler', placeholder: 'large' },
  { key: 'seats', kind: 'number', label: 'Seats at the table', icon: 'i-lucide-users', placeholder: '4' },
]
export const knownFeature = (key: string) => KNOWN.find(k => k.key === key)
export const KNOWN_FEATURES = KNOWN

let counter = 0
export const featureRowId = () => `f${++counter}`

export function toFeatureRows(features: SeatFeatures | null | undefined): FeatureRow[] {
  return Object.entries(features ?? {}).map(([key, v]) => ({
    id: featureRowId(),
    key,
    kind: typeof v === 'boolean' ? 'boolean' : typeof v === 'number' ? 'number' : 'text',
    value: typeof v === 'boolean' ? v : String(v),
  }))
}

const NUMBER = /^-?\d+(\.\d+)?$/

export const featureRowsSchema = z.array(z.object({
  id: z.string(),
  key: z.string(),
  kind: z.enum(['boolean', 'number', 'text']),
  value: z.union([z.boolean(), z.string()]),
})).max(20, 'A seat can have at most 20 features').superRefine((rows, ctx) => {
  const seen = new Set<string>()
  rows.forEach((row, i) => {
    const key = row.key.trim()
    if (!key) ctx.addIssue({ code: 'custom', path: [i, 'key'], message: 'Name the feature' })
    else if (key.length > 30) ctx.addIssue({ code: 'custom', path: [i, 'key'], message: 'Use at most 30 characters' })
    else if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [i, 'key'], message: 'Already listed' })
    seen.add(key)
    const v = typeof row.value === 'string' ? row.value.trim() : row.value
    if (row.kind === 'number' && (typeof v !== 'string' || !NUMBER.test(v)))
      ctx.addIssue({ code: 'custom', path: [i, 'value'], message: 'Enter a number' })
    if (row.kind === 'text' && typeof v === 'string' && (v.length < 1 || v.length > 50))
      ctx.addIssue({ code: 'custom', path: [i, 'value'], message: v ? 'Use at most 50 characters' : 'Enter a value' })
  })
}).transform((rows): SeatFeatures => Object.fromEntries(rows.map((row) => {
  const v = typeof row.value === 'string' ? row.value.trim() : row.value
  return [row.key.trim(), row.kind === 'number' ? Number(v) : row.kind === 'boolean' ? Boolean(v) : String(v)]
})))
</script>

<script setup lang="ts">
/**
 * Key / value editor for a seat's features. Known keys (power, window, lamp,
 * monitor, desk, seats) get their words and icons; anything else is a custom
 * yes/no, number or text feature. Field errors come from the parent UForm
 * (names `<name>.<index>.key|value`).
 */

const props = withDefaults(defineProps<{
  /** Form field name of the rows, for error paths. */
  name?: string
  disabled?: boolean
}>(), { name: 'features', disabled: false })

const rows = defineModel<FeatureRow[]>({ required: true })

function add(key: string, kind: FeatureKind) {
  rows.value = [...rows.value, { id: featureRowId(), key, kind, value: kind === 'boolean' ? true : '' }]
}

function remove(id: string) {
  rows.value = rows.value.filter(r => r.id !== id)
}

function update(id: string, patch: Partial<FeatureRow>) {
  rows.value = rows.value.map(r => (r.id === id ? { ...r, ...patch } : r))
}

const addItems = computed<DropdownMenuItem[][]>(() => [
  KNOWN.filter(k => !rows.value.some(r => r.key.trim() === k.key)).map(k => ({ label: k.label, icon: k.icon, onSelect: () => add(k.key, k.kind) })),
  [
    { label: 'Custom yes / no', icon: 'i-lucide-toggle-left', onSelect: () => add('', 'boolean') },
    { label: 'Custom number', icon: 'i-lucide-hash', onSelect: () => add('', 'number') },
    { label: 'Custom text', icon: 'i-lucide-type', onSelect: () => add('', 'text') },
  ],
].filter(group => group.length))

const full = computed(() => rows.value.length >= 20)
</script>

<template>
  <div>
    <ul
      v-if="rows.length"
      class="divide-y divide-default border-y border-default"
    >
      <li
        v-for="(row, i) in rows"
        :key="row.id"
        class="grid grid-cols-[minmax(0,1fr)_auto_28px] items-start gap-2 py-1.5"
      >
        <div class="flex min-h-8 min-w-0 items-center gap-2">
          <template v-if="knownFeature(row.key)">
            <UIcon
              :name="knownFeature(row.key)!.icon"
              class="size-3.5 flex-none text-muted"
            />
            <span class="truncate text-default">{{ knownFeature(row.key)!.label }}</span>
            <span class="font-mono text-xs text-muted">{{ row.key }}</span>
          </template>
          <UFormField
            v-else
            :name="`${props.name}.${i}.key`"
            class="w-full"
            :ui="{ error: 'mt-1' }"
          >
            <UInput
              :model-value="row.key"
              size="sm"
              maxlength="30"
              placeholder="Feature name"
              :aria-label="`Feature ${i + 1} name`"
              class="w-full font-mono"
              :disabled="disabled"
              @update:model-value="v => update(row.id, { key: String(v) })"
            />
          </UFormField>
        </div>

        <UFormField
          :name="`${props.name}.${i}.value`"
          :ui="{ error: 'mt-1' }"
        >
          <div class="flex min-h-8 items-center">
            <USwitch
              v-if="row.kind === 'boolean'"
              :model-value="row.value === true"
              size="sm"
              :label="row.value === true ? 'Yes' : 'No'"
              :aria-label="`${knownFeature(row.key)?.label ?? (row.key || 'Feature')}: yes or no`"
              :disabled="disabled"
              @update:model-value="v => update(row.id, { value: v })"
            />
            <UInput
              v-else
              :model-value="String(row.value)"
              size="sm"
              :inputmode="row.kind === 'number' ? 'decimal' : 'text'"
              :maxlength="row.kind === 'text' ? 50 : 16"
              :placeholder="knownFeature(row.key)?.placeholder ?? (row.kind === 'number' ? '0' : 'Value')"
              :aria-label="`${knownFeature(row.key)?.label ?? (row.key || 'Feature')} value`"
              :class="row.kind === 'number' ? 'w-20 font-mono' : 'w-32'"
              :disabled="disabled"
              @update:model-value="v => update(row.id, { value: String(v) })"
            />
          </div>
        </UFormField>

        <UButton
          color="neutral"
          variant="ghost"
          size="sm"
          icon="i-lucide-x"
          square
          class="mt-0.5"
          :aria-label="`Remove ${knownFeature(row.key)?.label ?? (row.key || 'feature')}`"
          :disabled="disabled"
          @click="remove(row.id)"
        />
      </li>
    </ul>
    <p
      v-else
      class="text-xs text-muted"
    >
      No features. Members filter seats by features such as power and window.
    </p>

    <UFormField
      :name="props.name"
      :ui="{ error: 'mt-1' }"
    >
      <UDropdownMenu
        :items="addItems"
        :disabled="disabled || full"
        :content="{ align: 'start' }"
      >
        <UButton
          class="mt-2"
          color="neutral"
          variant="ghost"
          size="sm"
          icon="i-lucide-plus"
          :disabled="disabled || full"
        >
          Add feature
        </UButton>
      </UDropdownMenu>
    </UFormField>
  </div>
</template>
