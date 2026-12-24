<script setup lang="ts">
/** Active places with how many seats are free for the next 15 minutes (GET /seats/available). */
import type { PlaceResponse } from '#shared/types/api'

export interface PlaceNow {
  place: PlaceResponse
  /** Seats free now→+15 min; null when the place is closed in that window. */
  free: number | null
  /** Active seats. */
  seats: number
}

defineProps<{
  places: PlaceNow[] | null
  pending: boolean
  error: string | null
}>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <section aria-labelledby="places-heading">
    <AdminOverviewSectionBar
      id="places-heading"
      title="Places"
      :count="places?.length"
      :link="{ to: '/admin/places', label: 'Places & seats' }"
    />
    <div
      v-if="pending && !places"
      class="grid gap-3 px-4 py-3"
      aria-busy="true"
    >
      <USkeleton
        v-for="i in 4"
        :key="i"
        class="h-4"
      />
    </div>
    <ErrorState
      v-else-if="error && !places"
      compact
      :message="error"
      :retrying="pending"
      @retry="$emit('retry')"
    />
    <p
      v-else-if="places && !places.length"
      class="px-4 py-3 text-muted"
    >
      No active places.
    </p>
    <ul
      v-else-if="places"
      class="py-1.5"
    >
      <li
        v-for="p in places"
        :key="p.place.id"
      >
        <NuxtLink
          :to="`/admin/bookings?place=${p.place.id}`"
          class="flex min-h-10 items-center gap-3 px-4 py-1.5 outline-none hover:bg-elevated focus-visible:bg-elevated"
        >
          <UIcon
            :name="PLACE_TYPE[p.place.type].icon"
            class="size-4 flex-none text-muted"
          />
          <span class="min-w-0 flex-1 truncate text-highlighted">{{ p.place.name }}</span>
          <span
            v-if="p.free === null"
            class="text-xs text-muted"
          >Closed now</span>
          <span
            v-else
            class="text-xs whitespace-nowrap text-muted"
          ><b class="num text-[0.8125rem] font-medium text-highlighted">{{ p.free }}</b> of <span class="num">{{ p.seats }}</span> free</span>
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>
