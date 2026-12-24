<script setup lang="ts">
/** Place type filter: one quiet row of toggles ("All · Libraries · Cafés …"). */
import type { PlaceType } from '#shared/types/api'
import { PLACE_TYPE_PLURAL } from './-format'

const model = defineModel<PlaceType | undefined>({ required: true })

const options: { value: PlaceType | undefined, label: string }[] = [
  { value: undefined, label: 'All' },
  ...(Object.keys(PLACE_TYPE_PLURAL) as PlaceType[]).map(value => ({ value, label: PLACE_TYPE_PLURAL[value] })),
]
</script>

<template>
  <div
    role="group"
    aria-label="Place type"
    class="-mx-5 flex gap-1.5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0"
  >
    <button
      v-for="o in options"
      :key="o.label"
      type="button"
      class="h-10 flex-none rounded-md border px-3.5 text-sm font-medium transition-colors duration-150 md:h-9"
      :class="model === o.value
        ? 'border-inverted bg-inverted text-inverted'
        : 'border-accented text-toned hover:bg-muted hover:text-default'"
      :aria-pressed="model === o.value"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
