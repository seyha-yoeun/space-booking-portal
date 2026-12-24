<script setup lang="ts">
/**
 * What happened to a booking, newest first: its events (with who did them)
 * merged with the alerts the member was sent about it.
 */
import type { AdminBookingDetailResponse, BookingEventResponse, NotificationResponse, UserDetailResponse } from '#shared/types/api'

const props = defineProps<{
  booking: AdminBookingDetailResponse
  notifications: NotificationResponse[]
  /** Account by id (members and staff), undefined while loading. */
  people: (id: string) => UserDetailResponse | null | undefined
}>()

type Item
  = | { id: string, icon: string, at: string, kind: 'event', event: BookingEventResponse }
    | { id: string, icon: string, at: string, kind: 'alert', alert: NotificationResponse }

const items = computed<Item[]>(() => {
  const events: Item[] = props.booking.events.map((event, i) => ({ id: `e${i}`, icon: EVENT_TYPE[event.type].icon, at: event.createdAt, kind: 'event', event }))
  const alerts: Item[] = props.notifications.map(alert => ({ id: alert.id, icon: NOTIFICATION_CHANNEL[alert.channel].icon, at: alert.sentAt ?? alert.scheduledAt, kind: 'alert', alert }))
  return [...events, ...alerts].sort((a, b) => b.at.localeCompare(a.at))
})

const tz = computed(() => props.booking.seat.timezone)
const memberName = computed(() => props.people(props.booking.userId)?.name ?? 'The member')

function actorName(e: BookingEventResponse): string {
  if (!e.actorUserId) return 'Someone'
  const p = props.people(e.actorUserId)
  return p?.name ?? (p === null ? 'A former account' : '…')
}
/** Staff acting on the member's booking (as opposed to the member themself). */
const byStaff = (e: BookingEventResponse) => !!e.actorUserId && e.actorUserId !== props.booking.userId

const range = (s: string | null, e: string | null) => (s && e ? fmtRange(s, e, tz.value) : '')
const ALERT_STATUS: Record<NotificationResponse['status'], string> = { SENT: 'sent', PENDING: 'scheduled', FAILED: 'failed', SKIPPED: 'skipped' }
</script>

<template>
  <ActivityTimeline
    :items="items"
    :timezone="tz"
  >
    <template #default="{ item }">
      <template v-if="item.kind === 'alert'">
        <b>“{{ NOTIFICATION_TYPE[item.alert.type].label }}”</b> {{ ALERT_STATUS[item.alert.status] }} on {{ NOTIFICATION_CHANNEL[item.alert.channel].label }}
        <span
          v-if="item.alert.status === 'FAILED' && item.alert.lastError"
          class="block text-xs text-error"
        >{{ item.alert.lastError }}</span>
      </template>
      <template v-else-if="item.event.actorSystem || !item.event.actorUserId">
        <template v-if="item.event.type === 'OVERDUE'">
          Marked <b>checkout overdue</b> automatically
        </template>
        <template v-else-if="item.event.type === 'EXPIRED'">
          Marked <b>no-show</b> automatically
        </template>
        <template v-else-if="item.event.type === 'CANCELLED'">
          <b>Cancelled</b> automatically<template v-if="booking.cancelReason">
            · {{ booking.cancelReason }}
          </template>
        </template>
        <template v-else>
          {{ EVENT_TYPE[item.event.type].label }} automatically
        </template>
      </template>
      <template v-else>
        <b>{{ actorName(item.event) }}</b>
        <template v-if="item.event.type === 'CREATED'">
          booked {{ booking.seat.label }}<template v-if="byStaff(item.event)">
            for {{ memberName }}
          </template>
        </template>
        <template v-else-if="item.event.type === 'MODIFIED'">
          changed the time from <span class="font-mono">{{ range(item.event.oldStartAt, item.event.oldEndAt) }}</span>
          to <span class="font-mono">{{ range(item.event.newStartAt, item.event.newEndAt) }}</span>
        </template>
        <template v-else-if="item.event.type === 'EXTENDED'">
          extended to <span class="font-mono">{{ item.event.newEndAt ? fmtTime(item.event.newEndAt, tz) : '' }}</span>
        </template>
        <template v-else-if="item.event.type === 'CHECKED_IN'">
          <template v-if="byStaff(item.event)">
            checked {{ memberName }} in manually
          </template>
          <template v-else>
            checked in{{ booking.checkInMethod === 'QR' ? ' with QR' : '' }}
          </template>
        </template>
        <template v-else-if="item.event.type === 'CHECKED_OUT'">
          <template v-if="byStaff(item.event)">
            checked {{ memberName }} out manually
          </template>
          <template v-else>
            checked out{{ booking.checkOutMethod === 'QR' ? ' with QR' : '' }}
          </template>
        </template>
        <template v-else-if="item.event.type === 'OVERDUE_RESOLVED'">
          confirmed {{ booking.seat.label }} <b>is free</b>
        </template>
        <template v-else-if="item.event.type === 'CANCELLED'">
          cancelled the booking<template v-if="booking.cancelReason">
            · “{{ booking.cancelReason }}”
          </template>
        </template>
        <template v-else>
          {{ EVENT_TYPE[item.event.type].verb }} {{ booking.seat.label }}
        </template>
      </template>
    </template>
  </ActivityTimeline>
</template>
