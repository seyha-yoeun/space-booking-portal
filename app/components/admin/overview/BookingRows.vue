<script setup lang="ts">
/** The first rows of a bookings view ("Needs attention", "Arriving next"); each opens in the bookings console. */
import type { BookingResponse } from '#shared/types/api'

const props = defineProps<{
  headingId: string
  title: string
  /** The bookings view these rows come from, e.g. `/admin/bookings?view=attention`. */
  viewTo: string
  empty: { title: string, description: string, icon: string }
  bookings: BookingResponse[] | null
  /** Everything in that view, not just the rows shown. */
  total: number | null
  now: Date
  pending: boolean
  error: string | null
  compact: boolean
}>()
defineEmits<{ retry: [] }>()

const more = computed(() => (props.total !== null && props.bookings ? props.total - props.bookings.length : 0))
</script>

<template>
  <section :aria-labelledby="headingId">
    <AdminOverviewSectionBar
      :id="headingId"
      :title="title"
      :count="total"
      :link="{ to: viewTo, label: 'View all' }"
    />
    <LoadingRows
      v-if="pending && !bookings"
      variant="console"
      :rows="4"
    />
    <ErrorState
      v-else-if="error && !bookings"
      compact
      :message="error"
      :retrying="pending"
      @retry="$emit('retry')"
    />
    <EmptyState
      v-else-if="bookings && !bookings.length"
      compact
      :icon="empty.icon"
      :title="empty.title"
      :description="empty.description"
    />
    <template v-else-if="bookings">
      <AdminBookingsRow
        v-for="b in bookings"
        :key="b.id"
        :booking="b"
        :now="now"
        :compact="compact"
        show-day
        :to="`${viewTo}&id=${b.id}`"
      />
      <NuxtLink
        v-if="more > 0"
        :to="viewTo"
        class="flex h-9 items-center border-b border-default px-4 pl-[38px] text-xs text-toned outline-none hover:bg-elevated hover:text-default focus-visible:bg-elevated"
      >
        {{ more }} more
      </NuxtLink>
    </template>
  </section>
</template>
