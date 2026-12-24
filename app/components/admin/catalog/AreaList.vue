<script setup lang="ts">
/** Areas of a place as console rows: name, floor, description, state, seats. A row opens the area for editing. */
import type { AreaResponse } from '#shared/types/api'

defineProps<{
  areas: AreaResponse[]
  seatCounts: Record<string, number>
}>()

defineEmits<{ edit: [area: AreaResponse] }>()

const md = useMediaQuery('(min-width: 768px)')
const cols = computed(() => (md.value ? 'minmax(0,1fr) 64px minmax(0,1.4fr) 76px 56px' : 'minmax(0,1fr) 76px 48px'))
</script>

<template>
  <div>
    <div
      class="grid h-8 items-center gap-x-2 border-b border-default px-4 text-xs text-muted"
      :style="{ gridTemplateColumns: cols }"
      aria-hidden="true"
    >
      <span>Area</span>
      <span class="hidden md:block">Floor</span>
      <span class="hidden md:block">Description</span>
      <span>State</span>
      <span class="text-right">Seats</span>
    </div>
    <ConsoleRow
      v-for="area in areas"
      :key="area.id"
      :cols="cols"
      @select="$emit('edit', area)"
    >
      <span
        class="truncate font-medium"
        :class="area.isActive ? 'text-highlighted' : 'text-toned'"
      >{{ area.name }}</span>
      <span class="hidden truncate md:block">{{ area.floor ?? '—' }}</span>
      <span class="hidden truncate text-muted md:block">{{ area.description || '—' }}</span>
      <span
        class="inline-flex items-center gap-1.5"
        :class="area.isActive ? 'text-toned' : 'text-muted'"
      >
        <UIcon
          v-if="!area.isActive"
          name="i-lucide-eye-off"
          class="size-3.5"
        />
        {{ area.isActive ? 'Active' : 'Inactive' }}
      </span>
      <span class="num text-right text-highlighted">{{ seatCounts[area.id] ?? 0 }}</span>
    </ConsoleRow>
  </div>
</template>
