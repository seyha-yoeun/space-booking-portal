<script setup lang="ts">
/**
 * One alert the member was sent (or will be): icon and title from the
 * notification template, the channel, delivery status with its tone, a mono
 * stamp, and a link to the booking it is about.
 */
import type { NotificationResponse } from '#shared/types/api'

const props = defineProps<{ item: NotificationResponse, now: Date }>()

const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone
const type = computed(() => NOTIFICATION_TYPE[props.item.type])
const channel = computed(() => NOTIFICATION_CHANNEL[props.item.channel])
const delivery = computed(() => NOTIFICATION_STATUS[props.item.status])
const at = computed(() => props.item.sentAt ?? props.item.scheduledAt)
const stamp = computed(() => `${fmtDay(at.value, viewerTz, props.now)} ${fmtTime(at.value, viewerTz)}`)
</script>

<template>
  <div class="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3 border-b border-default py-4 md:grid-cols-[1.5rem_minmax(0,1fr)_auto] md:items-center md:gap-x-4">
    <UIcon
      :name="type.icon"
      class="mt-0.5 size-[18px] text-muted md:mt-0 md:self-start md:translate-y-0.5"
    />
    <div class="min-w-0">
      <p class="text-[0.9375rem] font-medium text-highlighted">
        {{ type.label }}
      </p>
      <p class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.8125rem] text-muted">
        <span class="inline-flex items-center gap-1.5">
          <UIcon
            :name="channel.icon"
            class="size-3.5"
          />{{ channel.label }}
        </span>
        <span aria-hidden="true">·</span>
        <StatusDot
          :tone="delivery.tone"
          :label="delivery.label"
          :class="item.status === 'FAILED' ? TONE.overdue.text : 'text-toned'"
        />
      </p>
      <time
        :datetime="at"
        class="mt-1 block font-mono text-xs text-muted"
      ><span
        v-if="item.status === 'PENDING'"
        class="font-sans text-[0.8125rem]"
      >Due </span>{{ stamp }}</time>
    </div>
    <NuxtLink
      v-if="item.bookingId"
      :to="`/bookings/${item.bookingId}`"
      class="col-start-2 mt-2 inline-flex items-center gap-0.5 justify-self-start rounded-sm text-[0.8125rem] font-medium text-toned hover:text-default md:col-start-3 md:mt-0"
    >
      View booking
      <UIcon
        name="i-lucide-chevron-right"
        class="size-4"
      />
    </NuxtLink>
  </div>
</template>
