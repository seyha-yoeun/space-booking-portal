<script setup lang="ts">
/**
 * What the seat colours mean, and feature toggles (Power, Window…) that dim
 * the free seats without that feature. The legend shows from tablet up; the
 * toggles show everywhere.
 */
import type { SeatFeature } from '~/utils/vocabulary'

defineProps<{ features: SeatFeature[] }>()
const active = defineModel<string[]>({ required: true })

function toggle(short: string) {
  active.value = active.value.includes(short) ? active.value.filter(f => f !== short) : [...active.value, short]
}

const legend = [
  { label: 'Free', swatch: 'border border-accented bg-default' },
  { label: 'Yours', swatch: 'bg-inverted' },
  { label: 'Booked', swatch: 'bg-accented' },
  { label: 'Out of service', swatch: 'border border-dashed border-accented' },
]
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-5 gap-y-2">
    <ul
      class="hidden items-center gap-5 text-[0.8125rem] text-toned md:flex"
      aria-label="Seat colours"
    >
      <li
        v-for="l in legend"
        :key="l.label"
        class="inline-flex items-center gap-2"
      >
        <i
          class="size-3.5 rounded-[3px]"
          :class="l.swatch"
          aria-hidden="true"
        />{{ l.label }}
      </li>
    </ul>
    <div
      v-if="features.length"
      role="group"
      aria-label="Highlight seats with"
      class="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:px-0"
    >
      <button
        v-for="f in features"
        :key="f.short"
        type="button"
        class="inline-flex h-[30px] flex-none items-center gap-1.5 rounded-md border px-2.5 text-[0.8125rem] transition-colors duration-150"
        :class="active.includes(f.short) ? 'border-inverted bg-inverted text-inverted' : 'border-accented text-highlighted hover:bg-muted'"
        :aria-pressed="active.includes(f.short)"
        @click="toggle(f.short)"
      >
        <UIcon
          :name="f.icon"
          class="size-3.5"
        />
        {{ f.short }}
      </button>
    </div>
  </div>
</template>
