<script setup lang="ts">
/** Label / value facts of a booking: member, time, attendance, extensions, source, alerts. */
import type { AdminBookingDetailResponse, BookingPolicy, UserDetailResponse } from '#shared/types/api'
import { METHOD_WORD, checkInCloses, checkInOpens, shortDay } from './model'

const props = defineProps<{
  booking: AdminBookingDetailResponse
  /** undefined while loading, null when the account can't be read. */
  member: UserDetailResponse | null | undefined
  /** null while the place's policy is unknown. */
  policy: BookingPolicy | null
}>()

const tz = computed(() => props.booking.seat.timezone)
const day = computed(() => localDateKey(props.booking.startAt, tz.value))

/** "16:13", or "Sat 5 Dec 16:13" when it is not the booking's day. */
function stamp(at: string) {
  return localDateKey(at, tz.value) === day.value ? fmtTime(at, tz.value) : `${shortDay(at, tz.value)} ${fmtTime(at, tz.value)}`
}

const noShows = computed(() => {
  const n = props.member?.noShowCount ?? 0
  return n ? `${n} no-show${n === 1 ? '' : 's'}` : null
})
const telegram = computed(() => props.member?.linkedAccounts.telegram)
</script>

<template>
  <PropertyList>
    <PropertyRow label="Member">
      <template v-if="member">
        <UserAvatar
          :name="member.name"
          :src="member.avatarUrl"
          size="xs"
        />
        <NuxtLink
          :to="`/admin/users?id=${member.id}`"
          class="rounded-sm text-highlighted hover:underline focus-visible:underline focus-visible:outline-none"
        >
          {{ member.name }}
        </NuxtLink>
        <span
          v-if="noShows"
          class="text-muted"
        >· {{ noShows }}</span>
        <span
          v-if="!member.isActive"
          class="text-muted"
        >· suspended</span>
      </template>
      <USkeleton
        v-else-if="member === undefined"
        class="h-3 w-32"
      />
      <span
        v-else
        class="text-muted"
      >Account unavailable</span>
    </PropertyRow>
    <PropertyRow label="Time">
      <span class="font-mono text-[12.5px]">{{ shortDay(booking.startAt, tz) }} · <TimeRange
        :start="booking.startAt"
        :end="booking.endAt"
        :timezone="tz"
      /></span>
    </PropertyRow>
    <PropertyRow label="Checked in">
      <template v-if="booking.checkedInAt">
        <span class="font-mono text-[12.5px]">{{ stamp(booking.checkedInAt) }}</span>
        {{ booking.checkInMethod === 'QR' ? 'with QR' : booking.checkInMethod ? METHOD_WORD[booking.checkInMethod] : '' }}
      </template>
      <span
        v-else-if="booking.status === 'PENDING' && policy"
        class="text-muted"
      >Not yet · window <span class="font-mono text-[12.5px]">{{ fmtTime(checkInOpens(booking), tz) }}–{{ fmtTime(checkInCloses(booking, policy), tz) }}</span></span>
      <span
        v-else
        class="text-muted"
      >{{ booking.status === 'PENDING' ? 'Not yet' : 'No' }}</span>
    </PropertyRow>
    <PropertyRow
      v-if="booking.checkedOutAt"
      label="Checked out"
    >
      <span class="font-mono text-[12.5px]">{{ stamp(booking.checkedOutAt) }}</span>
      {{ booking.checkOutMethod === 'QR' ? 'with QR' : booking.checkOutMethod ? METHOD_WORD[booking.checkOutMethod] : '' }}
    </PropertyRow>
    <PropertyRow
      v-if="booking.expiredAt"
      label="No-show"
    >
      Released at <span class="font-mono text-[12.5px]">{{ stamp(booking.expiredAt) }}</span>
    </PropertyRow>
    <PropertyRow
      v-if="booking.cancelledAt"
      label="Cancelled"
    >
      <span class="font-mono text-[12.5px]">{{ stamp(booking.cancelledAt) }}</span>
      <span
        v-if="booking.cancelReason"
        class="text-toned"
      >“{{ booking.cancelReason }}”</span>
    </PropertyRow>
    <PropertyRow label="Extensions">
      {{ booking.extensionCount }}<template v-if="policy">
        of {{ policy.maxExtensions }}
      </template>
    </PropertyRow>
    <PropertyRow label="Source">
      {{ BOOKING_SOURCE[booking.source] }}
    </PropertyRow>
    <PropertyRow label="Alerts">
      <template v-if="telegram?.linked">
        <UIcon
          name="i-lucide-send"
          class="size-3.5 text-toned"
        />
        Telegram{{ telegram.username ? ` @${telegram.username}` : '' }}
      </template>
      <USkeleton
        v-else-if="member === undefined"
        class="h-3 w-28"
      />
      <span
        v-else
        class="text-muted"
      >No Telegram linked</span>
    </PropertyRow>
  </PropertyList>
</template>
