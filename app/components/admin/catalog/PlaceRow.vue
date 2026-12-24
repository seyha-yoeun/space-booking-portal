<script setup lang="ts">
/** One place in the console list: type icon, name, address, time zone, state, date added. Opens the place. */
import type { PlaceResponse } from '#shared/types/api'

defineProps<{ place: PlaceResponse, cols: string }>()
</script>

<template>
  <ConsoleRow
    :cols="cols"
    :to="`/admin/places/${place.id}`"
  >
    <UTooltip
      :text="PLACE_TYPE[place.type].label"
      :content="{ side: 'right' }"
    >
      <UIcon
        :name="PLACE_TYPE[place.type].icon"
        class="size-4 text-muted"
        :aria-label="PLACE_TYPE[place.type].label"
      />
    </UTooltip>
    <span class="truncate font-medium text-highlighted">{{ place.name }}</span>
    <span class="hidden truncate lg:block">{{ place.address }}</span>
    <span class="hidden truncate font-mono text-[12.5px] lg:block">{{ place.timezone }}</span>
    <span
      class="inline-flex items-center gap-1.5"
      :class="place.isActive ? 'text-toned' : 'text-muted'"
    >
      <UIcon
        v-if="!place.isActive"
        name="i-lucide-eye-off"
        class="size-3.5"
      />
      {{ place.isActive ? 'Active' : 'Inactive' }}
    </span>
    <span class="hidden text-right text-xs text-muted sm:block">{{ fmtDay2(place.createdAt) }}</span>
  </ConsoleRow>
</template>
