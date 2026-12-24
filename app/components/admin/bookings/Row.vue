<script setup lang="ts">
/**
 * One booking in a console list (board 5 columns): mark, seat, place, member,
 * time in the place's timezone, the live note in its state colour, and age.
 * Below md the place and age drop out and the note moves under the member.
 */
import type { BookingResponse } from '#shared/types/api'
import { useBookingDirectory } from './data'
import { ageLabel, liveNote, markOf, relativeDay } from './model'

const props = withDefaults(defineProps<{
  booking: BookingResponse
  now: Date
  selected?: boolean
  /** Below md: two-line rows without place and age. */
  compact?: boolean
  /** Lists that span several days show the day next to the time. */
  showDay?: boolean
  /** Navigate instead of emitting `select`. */
  to?: string
}>(), { selected: false, compact: false, showDay: false, to: undefined })

defineEmits<{ select: [] }>()

const directory = useBookingDirectory()
const member = computed(() => directory.user(props.booking.userId))
const memberName = computed(() => member.value?.name ?? (member.value === null ? 'Unknown member' : null))
const note = computed(() => liveNote(props.booking, props.now, directory.policy(props.booking.seat.placeId)))
const mark = computed(() => markOf(props.booking, props.now))
const tz = computed(() => props.booking.seat.timezone)
const day = computed(() => relativeDay(props.booking.startAt, tz.value, props.now))

const cols = computed(() => {
  const time = props.showDay ? '184px' : '100px'
  return props.compact
    ? `14px 34px minmax(0,1fr) ${props.showDay ? 'auto' : '88px'}`
    : `14px 40px minmax(90px,1fr) minmax(120px,160px) ${time} minmax(150px,1.5fr) 36px`
})
</script>

<template>
  <ConsoleRow
    :cols="cols"
    :selected="selected"
    :to="to"
    :data-booking-id="booking.id"
    :class="compact ? 'py-1.5' : ''"
    @select="$emit('select')"
  >
    <StatusMark
      :status="booking.status"
      :tone="mark.tone"
      :mark="mark.mark"
    />
    <span class="font-mono font-medium text-highlighted">{{ booking.seat.label }}</span>

    <template v-if="!compact">
      <span class="truncate">{{ booking.seat.placeName }}</span>
      <span class="flex min-w-0 items-center gap-2 text-highlighted">
        <UserAvatar
          :name="memberName"
          :src="member?.avatarUrl"
          size="xs"
        />
        <span
          v-if="memberName"
          class="truncate"
        >{{ memberName }}</span>
        <USkeleton
          v-else
          class="h-3 w-24"
        />
      </span>
      <span class="flex items-baseline gap-2 text-[12.5px] text-highlighted">
        <span
          v-if="showDay"
          class="w-[78px] flex-none truncate text-xs text-muted"
        >{{ day }}</span>
        <TimeRange
          :start="booking.startAt"
          :end="booking.endAt"
          :timezone="tz"
        />
      </span>
      <span
        class="truncate"
        :class="note.tone ? TONE[note.tone].text : ''"
        :title="note.text"
      >{{ note.text }}</span>
      <time
        class="num text-right text-xs text-muted"
        :datetime="booking.createdAt"
        :title="`Booked ${fmtStamp(booking.createdAt)}`"
      >{{ ageLabel(booking.createdAt, now) }}</time>
    </template>

    <template v-else>
      <span class="flex min-w-0 flex-col leading-[18px]">
        <span class="truncate text-highlighted">{{ memberName ?? '…' }}</span>
        <span
          class="truncate text-xs"
          :class="note.tone ? TONE[note.tone].text : 'text-muted'"
        >{{ note.text }}</span>
      </span>
      <span class="flex flex-col items-end leading-[18px]">
        <TimeRange
          :start="booking.startAt"
          :end="booking.endAt"
          :timezone="tz"
          class="text-xs text-highlighted"
        />
        <span
          v-if="showDay"
          class="text-xs text-muted"
        >{{ day }}</span>
        <span
          v-else
          class="truncate text-xs text-muted"
        >{{ booking.seat.placeName }}</span>
      </span>
    </template>
  </ConsoleRow>
</template>
