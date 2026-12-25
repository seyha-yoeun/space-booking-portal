<script setup lang="ts">
/** The alert filters as a row of toggle chips (one on at a time). Scrolls sideways on a phone. */
import type { AlertFilter } from './-alerts'
import { ALERT_FILTERS } from './-alerts'

const model = defineModel<AlertFilter>({ required: true })
</script>

<template>
  <div class="-mx-5 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden">
    <div
      role="group"
      aria-label="Show"
      class="flex w-max gap-2"
    >
      <button
        v-for="f in ALERT_FILTERS"
        :key="f.value"
        type="button"
        :aria-pressed="model === f.value"
        class="h-9 rounded-md border px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors duration-150"
        :class="model === f.value ? 'border-inverted bg-inverted text-inverted' : 'border-accented text-toned hover:bg-muted hover:text-default'"
        @click="model = f.value"
      >
        {{ f.label }}
      </button>
    </div>
  </div>
</template>
