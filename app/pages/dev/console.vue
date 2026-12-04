<script setup lang="ts">
/**
 * Living reference for the staff console (development builds only). Rebuilds
 * the approved "Admin · Bookings" board from shared primitives with static data.
 * Feature pages fetch real data; this page shows the intended composition.
 */
import type { BookingStatus } from '#shared/types/api'

definePageMeta({ layout: 'admin', access: 'public' })
useHead({ title: 'Design system · Console' })

const TZ = 'Asia/Phnom_Penh'
const view = ref<'today' | 'attention' | 'upcoming' | 'all'>('today')
const selected = ref<string | null>('n9')
const counts = useConsoleCounts()
counts.value = { overdue: 2, adminRequests: 1 }

interface Row { id: string, seat: string, place: string, who: string, start: string, end: string, note: string, tone: StateTone, ago: string }
const groups: { status: BookingStatus, title?: string, rows: Row[], open: boolean }[] = [
  { status: 'CHECKOUT_OVERDUE', open: true, rows: [
    { id: 'n9', seat: 'N9', place: 'Orussey Night Desk', who: 'Visal Chhun', start: '2026-12-04T09:15:00Z', end: '2026-12-04T11:15:00Z', note: 'Overdue 34 min', tone: 'overdue', ago: 'yest.' },
    { id: 's2', seat: 'S2', place: 'Orussey Night Desk', who: 'Pisey Long', start: '2026-12-04T07:15:00Z', end: '2026-12-04T10:45:00Z', note: 'Overdue 1 h 4 min', tone: 'overdue', ago: '2 d' },
  ] },
  { status: 'PENDING', title: 'Not checked in yet', open: true, rows: [
    { id: 's3', seat: 'S3', place: 'Orussey Night Desk', who: 'Dara Sok', start: '2026-12-04T12:00:00Z', end: '2026-12-04T14:00:00Z', note: 'Late · closes 19:15', tone: 'missed', ago: '26 h' },
    { id: 'n7', seat: 'N7', place: 'Orussey Night Desk', who: 'Hannah Becker', start: '2026-12-04T12:00:00Z', end: '2026-12-04T15:00:00Z', note: 'Late · closes 19:15', tone: 'missed', ago: '3 h' },
  ] },
  { status: 'CHECKED_IN', open: true, rows: [
    { id: 'c4', seat: 'C4', place: 'Street 240 Study Café', who: 'Chenda Kim', start: '2026-12-04T10:30:00Z', end: '2026-12-04T12:30:00Z', note: 'Ends in 26 min', tone: 'ended', ago: '5 h' },
    { id: 'w2', seat: 'W2', place: 'Daun Penh Central Library', who: 'Sokunthea Ly', start: '2026-12-04T10:00:00Z', end: '2026-12-04T13:30:00Z', note: 'In since 17:05 · QR', tone: 'ended', ago: '1 d' },
    { id: 'n5', seat: 'N5', place: 'Orussey Night Desk', who: 'Arjun Mehta', start: '2026-12-04T11:00:00Z', end: '2026-12-04T14:00:00Z', note: 'In since 17:58 · QR', tone: 'ended', ago: '4 h' },
  ] },
  { status: 'PENDING', open: true, rows: [
    { id: 'm2', seat: 'M2', place: 'Street 240 Study Café', who: 'Lucas Ferreira', start: '2026-12-04T12:30:00Z', end: '2026-12-04T14:00:00Z', note: 'Check-in opens 19:15', tone: 'ended', ago: '6 h' },
    { id: 'b2', seat: 'B2', place: 'Bassac Riverside Reading Room', who: 'Nary Prak', start: '2026-12-04T13:00:00Z', end: '2026-12-04T15:00:00Z', note: 'Check-in opens 19:45', tone: 'ended', ago: '1 d' },
  ] },
  { status: 'EXPIRED', open: false, rows: [] },
  { status: 'COMPLETED', open: false, rows: [] },
  { status: 'CANCELLED', open: false, rows: [] },
]
const cols = '18px 40px minmax(120px,210px) minmax(120px,150px) 100px minmax(90px,1fr) 36px'

const events = [
  { id: '1', icon: 'i-lucide-send', at: '2026-12-04T11:30:00Z' },
  { id: '2', icon: 'i-lucide-alarm-clock', at: '2026-12-04T11:30:00Z' },
  { id: '3', icon: 'i-lucide-log-in', at: '2026-12-04T09:13:00Z' },
  { id: '4', icon: 'i-lucide-calendar', at: '2026-12-03T14:40:00Z' },
]
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Bookings">
        <ConsoleViewTabs
          v-model="view"
          :items="[
            { value: 'today', label: 'Today' },
            { value: 'attention', label: 'Needs attention', count: 4, alert: true },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'all', label: 'All' },
          ]"
        />
        <template #actions>
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-list-filter"
          >
            Filter
          </UButton>
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            icon="i-lucide-sliders-horizontal"
            class="hidden sm:inline-flex"
          >
            Display
          </UButton>
        </template>
      </ConsoleHeader>
      <ConsoleFilterBar summary="Grouped by status · 142 bookings">
        <ConsoleChip
          label="Date is"
          value="Fri 4 Dec"
          active
        />
        <ConsoleChip
          label="Place is"
          value="any"
        />
        <UButton
          color="neutral"
          variant="outline"
          size="xs"
          icon="i-lucide-plus"
          square
          aria-label="Add filter"
        />
      </ConsoleFilterBar>

      <div class="min-h-0 flex-1 overflow-y-auto">
        <ConsoleGroup
          v-for="(g, gi) in groups"
          :key="gi"
          :status="g.status"
          :title="g.title ?? BOOKING_STATUS[g.status].group"
          :count="g.rows.length || [6, 61, 9][gi - 4]"
          :open="g.open"
          :tone="g.title ? 'missed' : undefined"
          :mark="g.title ? 'ring' : undefined"
        >
          <ConsoleRow
            v-for="r in g.rows"
            :key="r.id"
            :cols="cols"
            :selected="selected === r.id"
            @select="selected = r.id"
          >
            <StatusMark
              :status="g.status"
              :tone="g.title ? 'missed' : undefined"
            />
            <span class="font-mono font-medium text-highlighted">{{ r.seat }}</span>
            <span class="truncate">{{ r.place }}</span>
            <span class="flex items-center gap-2 truncate text-highlighted"><UserAvatar
              :name="r.who"
              size="xs"
            />{{ r.who }}</span>
            <TimeRange
              :start="r.start"
              :end="r.end"
              :timezone="TZ"
              class="text-[12.5px] text-highlighted"
            />
            <span
              class="truncate"
              :class="r.tone === 'ended' ? '' : TONE[r.tone].text"
            >{{ r.note }}</span>
            <span class="text-right text-xs text-muted">{{ r.ago }}</span>
          </ConsoleRow>
        </ConsoleGroup>
      </div>
    </section>

    <ConsolePanel
      :open="!!selected"
      link="/admin/bookings?id=4E7C2A19"
      @close="selected = null"
    >
      <template #crumb>
        <span>Bookings</span><span>/</span><span class="font-mono text-toned">4E7C2A19</span>
      </template>
      <div class="px-5 pt-5 pb-8">
        <p class="flex items-baseline gap-2.5">
          <span class="font-mono text-[26px] font-medium tracking-[-0.04em] text-highlighted">N9</span>
          <span class="text-sm text-toned">Orussey Night Desk · Main hall</span>
        </p>
        <InlineAlert
          class="mt-4"
          tone="overdue"
          title="Checkout overdue since 18:30"
        >
          The booking ended at 18:15 and Visal hasn’t checked out, so N9 stays blocked. Resolve it once the seat is free.
          <template #actions>
            <UButton
              size="md"
              icon="i-lucide-check"
            >
              Seat is free
            </UButton>
            <UButton
              size="md"
              color="neutral"
              variant="ghost"
            >
              Check out manually
            </UButton>
            <UButton
              size="md"
              color="neutral"
              variant="outline"
              icon="i-lucide-ellipsis"
              square
              aria-label="More actions"
            />
          </template>
        </InlineAlert>
        <PropertyList class="mt-5">
          <PropertyRow label="Member">
            <UserAvatar
              name="Visal Chhun"
              size="xs"
            /><span class="text-highlighted">Visal Chhun</span><span class="text-muted">· 1 no-show</span>
          </PropertyRow>
          <PropertyRow label="Time">
            <span class="font-mono text-[12.5px]">Fri 4 Dec · 16:15–18:15</span>
          </PropertyRow>
          <PropertyRow label="Checked in">
            <span class="font-mono text-[12.5px]">16:13</span> with QR
          </PropertyRow>
          <PropertyRow label="Extensions">
            0 of 2
          </PropertyRow>
          <PropertyRow label="Source">
            Member app
          </PropertyRow>
          <PropertyRow label="Alerts">
            <UIcon
              name="i-lucide-send"
              class="size-3.5"
            /> Telegram @visal_chhun
          </PropertyRow>
        </PropertyList>
        <div class="mt-5 border-t border-default pt-4">
          <h3 class="mb-3 font-semibold text-highlighted">
            Activity
          </h3>
          <ActivityTimeline
            :items="events"
            :timezone="TZ"
          >
            <template #default="{ item }">
              <template v-if="item.id === '1'">
                <b>“You forgot to check out”</b> sent on Telegram
              </template>
              <template v-else-if="item.id === '2'">
                Marked <b>checkout overdue</b> automatically
              </template>
              <template v-else-if="item.id === '3'">
                <b>Visal Chhun</b> checked in with QR
              </template>
              <template v-else>
                <b>Visal Chhun</b> booked N9
              </template>
            </template>
          </ActivityTimeline>
        </div>
      </div>
    </ConsolePanel>
  </div>
</template>
