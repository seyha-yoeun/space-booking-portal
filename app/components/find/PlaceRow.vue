<script setup lang="ts">
/**
 * One place in the list: name, type · address, and its open state now. The
 * state comes from the place's detail (null when it could not load: the row
 * then shows no hours) and keeps itself current in <FindOpenNow>.
 */
import type { PlaceDetailResponse, PlaceResponse } from '#shared/types/api'

defineProps<{
  place: PlaceResponse
  detail: PlaceDetailResponse | null
}>()
</script>

<template>
  <li class="border-b border-default">
    <NuxtLink
      :to="`/places/${place.id}`"
      class="group -mx-3 flex items-center gap-4 rounded-md px-3 py-4 transition-colors duration-150 hover:bg-muted md:gap-8 md:py-5"
    >
      <div class="min-w-0 flex-1">
        <p class="truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-highlighted md:text-[1.0625rem]">
          {{ place.name }}
        </p>
        <p class="mt-0.5 truncate text-[0.8125rem] text-muted">
          {{ PLACE_TYPE[place.type].label }}<span
            class="px-1.5 text-dimmed"
            aria-hidden="true"
          >·</span>{{ place.address }}
        </p>
        <div
          v-if="detail"
          class="mt-1.5 text-[0.8125rem] md:hidden"
        >
          <FindOpenNow :place="detail" />
        </div>
      </div>
      <div
        v-if="detail"
        class="hidden flex-none text-sm md:block"
      >
        <FindOpenNow :place="detail" />
      </div>
      <UIcon
        name="i-lucide-chevron-right"
        class="size-4 flex-none text-muted transition-transform duration-150 group-hover:translate-x-0.5"
      />
    </NuxtLink>
  </li>
</template>
