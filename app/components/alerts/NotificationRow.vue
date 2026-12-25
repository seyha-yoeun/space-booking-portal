<script setup lang="ts">
/**
 * One alert the member was sent (or will be): a tone-tinted icon, the title,
 * the booking it is about, how it went out (channel + delivery state) and when.
 * The whole row opens the booking pass when there is one.
 * `compact` (bell menu): no delivery line, relative stamps.
 */
import type { NotificationResponse } from '#shared/types/api'
import { NuxtLink } from '#components'
import { VIEWER_TZ, alertAt } from './-alerts'

const props = withDefaults(defineProps<{
  item: NotificationResponse
  /** Arrived since the member last looked. */
  unread?: boolean
  /** Due later (reads "Due 23:00"). */
  upcoming?: boolean
  compact?: boolean
}>(), { unread: false, upcoming: false, compact: false })

const type = computed(() => NOTIFICATION_TYPE[props.item.type])
const channel = computed(() => NOTIFICATION_CHANNEL[props.item.channel])
const delivery = computed(() => NOTIFICATION_STATUS[props.item.status])
const at = computed(() => alertAt(props.item))
const dayKey = computed(() => localDateKey(at.value, VIEWER_TZ))
</script>

<template>
  <component
    :is="item.bookingId ? NuxtLink : 'div'"
    :to="item.bookingId ? `/bookings/${item.bookingId}` : undefined"
    class="group grid grid-cols-[2rem_minmax(0,1fr)_auto] items-start gap-x-3 rounded-md px-2"
    :class="[
      compact ? 'py-2.5' : '-mx-2 py-3 md:gap-x-4',
      item.bookingId && 'transition-colors duration-150 hover:bg-muted focus-visible:outline-offset-0',
    ]"
  >
    <AlertsIconCircle
      :icon="type.icon"
      :tone="type.tone"
      :unread="unread"
      class="row-span-3"
    />

    <p
      class="min-w-0 pt-0.5 text-sm leading-5 font-medium text-highlighted"
      :class="compact && 'truncate'"
    >
      <span
        v-if="unread"
        class="sr-only"
      >New: </span>
      {{ type.label }}
    </p>

    <span class="flex items-center gap-2 justify-self-end pt-0.5">
      <AlertsRowTime
        :at="at"
        :due="upcoming"
        :relative="compact && !upcoming"
      />
      <UIcon
        v-if="item.bookingId && !compact"
        name="i-lucide-chevron-right"
        class="-mr-1 hidden size-4 text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 md:block"
        aria-hidden="true"
      />
    </span>

    <AlertsBookingContext
      v-if="item.bookingId"
      :booking-id="item.bookingId"
      :day-key="dayKey"
      :truncate="compact"
      class="col-span-2 col-start-2 mt-0.5"
      :class="!compact && 'sm:col-span-1'"
    />

    <p
      v-if="!compact"
      class="col-span-2 col-start-2 mt-1 flex items-center gap-2 text-xs text-muted sm:mt-0.5 sm:justify-self-end"
      :class="item.bookingId ? 'sm:col-span-1 sm:col-start-3 sm:row-start-2' : 'sm:col-span-2'"
    >
      <UIcon
        :name="channel.icon"
        class="size-3.5 flex-none"
        aria-hidden="true"
      />
      <span class="sr-only">{{ channel.label }}:</span>
      <StatusDot
        :tone="delivery.tone"
        :label="delivery.label"
        class="gap-1.5"
        :class="item.status === 'FAILED' ? TONE.overdue.text : 'text-toned'"
      />
    </p>
  </component>
</template>
