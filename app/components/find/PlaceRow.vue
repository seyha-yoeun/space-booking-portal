<script setup lang="ts">
/**
 * One place in the list: name, type · address, and today's hours. The hours
 * come from the place's detail, which loads after the list, so the right-hand
 * side shows a skeleton until it arrives.
 */
import type { PlaceDetailResponse, PlaceResponse } from '#shared/types/api'
import { openStatus } from './-format'

const props = defineProps<{
  place: PlaceResponse
  /** undefined = still loading; null = could not load. */
  detail: PlaceDetailResponse | null | undefined
  now: Date
}>()

const status = computed(() => (props.detail ? openStatus(props.detail, props.now) : null))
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
        <div class="mt-1.5 text-[0.8125rem] md:hidden">
          <FindOpenStatus
            v-if="status"
            :status="status"
          />
          <USkeleton
            v-else-if="detail === undefined"
            class="h-3.5 w-32"
          />
        </div>
      </div>
      <div class="hidden flex-none text-sm md:block">
        <FindOpenStatus
          v-if="status"
          :status="status"
        />
        <USkeleton
          v-else-if="detail === undefined"
          class="h-4 w-36"
        />
      </div>
      <UIcon
        name="i-lucide-chevron-right"
        class="size-4 flex-none text-muted transition-transform duration-150 group-hover:translate-x-0.5"
      />
    </NuxtLink>
  </li>
</template>
