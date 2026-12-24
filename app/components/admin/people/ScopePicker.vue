<script setup lang="ts">
/**
 * Scope checkboxes for an API client (API_CLIENT_SCOPES), each with what it
 * allows and whether any route accepts it yet ("Live") or it is reserved.
 */
import type { ApiClientScope } from '#shared/types/api'
import { API_CLIENT_SCOPES } from '#shared/domain'

const model = defineModel<ApiClientScope[]>({ required: true })
defineProps<{ disabled?: boolean }>()

function toggle(scope: ApiClientScope, on: boolean | 'indeterminate') {
  const set = new Set(model.value)
  if (on === true) set.add(scope)
  else set.delete(scope)
  // Keep the canonical order so the request is stable.
  model.value = API_CLIENT_SCOPES.map(s => s.value).filter(v => set.has(v))
}
</script>

<template>
  <ul class="divide-y divide-default rounded-lg border border-accented">
    <li
      v-for="s in API_CLIENT_SCOPES"
      :key="s.value"
      class="flex items-start gap-3 px-3 py-2.5"
    >
      <UCheckbox
        :id="`scope-${s.value}`"
        :model-value="model.includes(s.value)"
        :disabled="disabled"
        class="mt-0.5"
        @update:model-value="toggle(s.value, $event)"
      />
      <label
        :for="`scope-${s.value}`"
        class="min-w-0 flex-1 cursor-pointer"
      >
        <span class="flex items-center gap-2">
          <span class="font-mono text-[12.5px] text-highlighted">{{ s.value }}</span>
          <span
            class="inline-flex h-[18px] items-center gap-1 rounded-[5px] px-1.5 text-[11px]"
            :class="s.live ? 'bg-accented text-default' : 'border border-dashed border-accented text-muted'"
          >{{ s.live ? 'Live' : 'Reserved' }}</span>
        </span>
        <span class="mt-0.5 block text-xs leading-[18px] text-muted">{{ s.description }}</span>
      </label>
    </li>
  </ul>
</template>
