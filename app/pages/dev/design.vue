<script setup lang="ts">
/**
 * Living reference for the member app (development builds only; removed from
 * production in nuxt.config). Every shared primitive, in Concept A context.
 */
import type { BookingStatus } from '#shared/types/api'

definePageMeta({ access: 'public' })
useHead({ title: 'Design system · Member' })

const TZ = 'Asia/Phnom_Penh'
const statuses: BookingStatus[] = ['PENDING', 'CHECKED_IN', 'CHECKOUT_OVERDUE', 'EXPIRED', 'COMPLETED', 'CANCELLED']
const selected = ref<string[]>(['W2', 'W3'])
const email = ref('dara.sok@example.com')
const start = ref('14:00')
const dock = ref(false)
const confirm = useConfirm()
const toast = useToast()

const carrels = [
  { label: 'W1', state: 'booked' },
  { label: 'W2', state: 'free' },
  { label: 'W3', state: 'free' },
  { label: 'W4', state: 'free' },
  { label: 'W5', state: 'booked' },
  { label: 'W6', state: 'free' },
] as const

function toggle(label: string) {
  selected.value = selected.value.includes(label) ? selected.value.filter(s => s !== label) : [...selected.value, label].slice(-2)
}

async function askCancel() {
  const ok = await confirm({ title: 'Cancel this booking?', description: 'W2 and W3 will be released for others to book.', confirmLabel: 'Cancel booking', cancelLabel: 'Keep it', destructive: true })
  toast.add({ title: ok ? 'Booking cancelled' : 'Kept your booking', icon: ok ? 'i-lucide-ban' : 'i-lucide-check', color: 'neutral' })
}

const timeline = [
  { id: '1', icon: 'i-lucide-send', at: '2026-12-04T11:30:00Z' },
  { id: '2', icon: 'i-lucide-alarm-clock', at: '2026-12-04T11:30:00Z' },
  { id: '3', icon: 'i-lucide-log-in', at: '2026-12-04T09:13:00Z' },
  { id: '4', icon: 'i-lucide-calendar', at: '2026-12-03T14:40:00Z' },
]
</script>

<template>
  <div class="pb-40">
    <PageHeader
      :crumbs="[{ label: 'Places', to: '/dev/design' }, { label: 'Design system' }]"
      title="Daun Penh Central Library"
    >
      <template #meta>
        <span>Library</span>
        <span class="text-dimmed">·</span>
        <span>Street 92, Wat Phnom, Daun Penh</span>
        <span class="text-dimmed">·</span>
        <StatusDot
          tone="active"
          label="Open now"
          class="text-highlighted"
        />
        <span class="text-muted">until 21:00</span>
      </template>
      <template #aside>
        Your library card is linked<br><b class="font-medium text-highlighted">Member 88 · in good standing</b>
      </template>
      <template #actions>
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-info"
          square
          aria-label="About this place"
        />
      </template>
    </PageHeader>

    <!-- Type -->
    <section class="mt-14 border-t border-default pt-6">
      <SectionHeading
        title="Type"
        hint="Geist · Geist Mono for seats, times and ids"
      />
      <dl class="mt-4">
        <div class="grid gap-1 border-t border-default py-3 md:grid-cols-[150px_1fr] md:items-baseline">
          <dt class="text-caption text-muted">
            Display · 44/48 · 600
          </dt><dd class="text-display-sm md:text-display">
            Central Library
          </dd>
        </div>
        <div class="grid gap-1 border-t border-default py-3 md:grid-cols-[150px_1fr] md:items-baseline">
          <dt class="text-caption text-muted">
            Title · 20/28 · 600
          </dt><dd class="text-title">
            Choose up to 2 seats
          </dd>
        </div>
        <div class="grid gap-1 border-t border-default py-3 md:grid-cols-[150px_1fr] md:items-baseline">
          <dt class="text-caption text-muted">
            Body · 15/24
          </dt><dd class="text-body text-toned">
            Check in at the desk from 15 minutes before your start.
          </dd>
        </div>
        <div class="grid gap-1 border-t border-default py-3 md:grid-cols-[150px_1fr] md:items-baseline">
          <dt class="text-caption text-muted">
            Console · 13/20
          </dt><dd class="text-console text-toned">
            Visal Chhun · Orussey Night Desk · checked in 16:13 with QR
          </dd>
        </div>
        <div class="grid gap-1 border-t border-default py-3 md:grid-cols-[150px_1fr] md:items-baseline">
          <dt class="text-caption text-muted">
            Seat &amp; time · Mono
          </dt><dd class="font-mono text-[28px] font-medium tracking-[-0.04em]">
            W2 · <TimeRange
              start="2026-12-05T07:00:00Z"
              end="2026-12-05T09:00:00Z"
              :timezone="TZ"
            />
          </dd>
        </div>
      </dl>
    </section>

    <!-- Seats -->
    <section class="mt-12 border-t border-default pt-6">
      <SectionHeading
        title="Seats"
        hint="56 × 56 · radius 6"
      >
        <span class="inline-flex items-center gap-2 text-[0.8125rem] text-toned"><i class="size-3.5 rounded-[3px] border border-accented" />Free</span>
        <span class="inline-flex items-center gap-2 text-[0.8125rem] text-toned"><i class="size-3.5 rounded-[3px] bg-inverted" />Yours</span>
        <span class="inline-flex items-center gap-2 text-[0.8125rem] text-toned"><i class="size-3.5 rounded-[3px] bg-accented" />Booked</span>
        <span class="inline-flex items-center gap-2 text-[0.8125rem] text-toned"><i class="size-3.5 rounded-[3px] border border-dashed border-accented" />Out of service</span>
      </SectionHeading>
      <div class="mt-5 flex flex-wrap gap-6">
        <figure
          v-for="s in (['free', 'selected', 'booked', 'off'] as const)"
          :key="s"
          class="text-center"
        >
          <SeatTile
            :label="s === 'off' ? 'Q7' : 'W4'"
            :state="s"
            :hint="s === 'free' ? 'W4 · Window, power outlet' : undefined"
            detail="Free 14:00–18:30 today"
          />
          <figcaption class="mt-2 text-xs text-muted">
            {{ s }}
          </figcaption>
        </figure>
        <figure class="text-center">
          <SeatTile
            label="G2"
            :features="{ power: true, seats: 4 }"
            show-features
          />
          <figcaption class="mt-2 text-xs text-muted">
            features
          </figcaption>
        </figure>
        <figure class="text-center">
          <SeatTile
            label="G3"
            size="sm"
          />
          <figcaption class="mt-2 text-xs text-muted">
            sm 52
          </figcaption>
        </figure>
        <figure class="text-center">
          <SeatTile
            label="A1"
            size="xs"
          />
          <figcaption class="mt-2 text-xs text-muted">
            xs 40
          </figcaption>
        </figure>
      </div>

      <div class="mt-8 overflow-hidden rounded-lg border border-accented md:max-w-[400px]">
        <div class="relative px-6 pt-5 pb-6">
          <p class="text-sm font-semibold tracking-[-0.01em]">
            Window carrels
          </p>
          <p class="mt-0.5 mb-[18px] text-[0.8125rem] text-muted">
            Floor 2 · Single desks facing the river
          </p>
          <span class="absolute top-5 right-6 text-[0.8125rem] text-muted">4 free</span>
          <div class="flex flex-wrap gap-2">
            <SeatTile
              v-for="s in carrels"
              :key="s.label"
              :label="s.label"
              :state="s.state === 'booked' ? 'booked' : selected.includes(s.label) ? 'selected' : 'free'"
              :hint="`${s.label} · Window, power outlet`"
              detail="Free 14:00–18:30 today"
              @toggle="toggle(s.label)"
            />
          </div>
          <div class="mt-[18px] h-1.5 border-y border-accented" />
          <p class="mt-1.5 text-xs text-muted">
            River side
          </p>
        </div>
      </div>
    </section>

    <!-- Actions and fields -->
    <section class="mt-12 border-t border-default pt-6">
      <SectionHeading title="Actions and fields" />
      <div class="mt-5 flex flex-wrap items-center gap-2.5">
        <UButton
          size="lg"
          trailing-icon="i-lucide-arrow-right"
        >
          Reserve 2 seats
        </UButton>
        <UButton
          size="lg"
          color="neutral"
          variant="outline"
        >
          Change time
        </UButton>
        <UButton
          size="lg"
          color="neutral"
          variant="ghost"
        >
          Cancel
        </UButton>
        <UButton
          size="lg"
          color="error"
          variant="outline"
          @click="askCancel"
        >
          Cancel booking
        </UButton>
        <UButton
          size="lg"
          color="neutral"
          variant="outline"
          icon="i-lucide-timer"
          disabled
        >
          Extend
        </UButton>
        <UButton
          size="lg"
          loading
        >
          Reserving
        </UButton>
      </div>
      <div class="mt-6 grid gap-4 md:max-w-[620px] md:grid-cols-2">
        <UFormField
          label="Email"
          help="We send sign-in codes here."
        >
          <UInput
            v-model="email"
            size="lg"
            type="email"
            class="w-full"
          />
        </UFormField>
        <UFormField
          label="Start"
          error="Start must be on a 30-minute boundary."
        >
          <USelect
            v-model="start"
            size="lg"
            :items="['13:30', '14:00', '14:15', '14:30']"
            class="w-full font-mono"
          />
        </UFormField>
      </div>
    </section>

    <!-- States -->
    <section class="mt-12 border-t border-default pt-6">
      <SectionHeading
        title="Booking states"
        hint="Member words · staff words, same colour"
      />
      <table class="mt-4 w-full max-w-[620px] text-[0.8125rem]">
        <thead>
          <tr class="text-left text-xs text-muted">
            <th class="pb-2 font-medium">
              State
            </th><th class="pb-2 font-medium">
              Member sees
            </th><th class="pb-2 font-medium">
              Staff see
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="s in statuses"
            :key="s"
            class="border-t border-default"
          >
            <td class="py-2.5 font-mono text-xs">
              {{ s }}
            </td>
            <td class="py-2.5 text-toned">
              <StatusDot :status="s" />
            </td>
            <td class="py-2.5">
              <span class="dark inline-block rounded-[6px] bg-night p-0.5"><StatusChip :status="s" /></span>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="mt-6 grid gap-3 md:max-w-[620px]">
        <InlineAlert
          tone="reserved"
          title="Check-in is open"
        >
          Scan before 19:15 or the seat is released.
        </InlineAlert>
        <InlineAlert
          tone="overdue"
          title="Check out now"
        >
          Your booking ended at 18:15. Check out at the desk so the seat can be used.
        </InlineAlert>
        <InlineAlert
          tone="missed"
          title="You missed this booking"
        >
          You didn’t check in within 15 minutes, so the seat was released.
        </InlineAlert>
      </div>
    </section>

    <!-- Lists -->
    <section class="mt-12 grid gap-10 border-t border-default pt-6 md:grid-cols-2">
      <div>
        <SectionHeading
          title="Details and activity"
          as="h3"
        />
        <PropertyList class="mt-4 text-[0.8125rem]">
          <PropertyRow label="Seat">
            <span class="font-mono">W2, W3</span>
          </PropertyRow>
          <PropertyRow label="Time">
            <span class="font-mono">Sat 5 Dec · 14:00–16:00</span>
          </PropertyRow>
          <PropertyRow label="Status">
            <StatusDot status="PENDING" />
          </PropertyRow>
          <PropertyRow label="Alerts">
            <UIcon
              name="i-lucide-send"
              class="size-3.5 text-muted"
            /> Telegram @dara_sok
          </PropertyRow>
        </PropertyList>
        <ActivityTimeline
          class="mt-6"
          :items="timeline"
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
      <div>
        <SectionHeading
          title="Empty, error, loading"
          as="h3"
        />
        <div class="mt-4 divide-y divide-default border-y border-default">
          <EmptyState
            icon="i-lucide-ticket"
            title="No upcoming bookings"
            description="Find a seat and it will show up here with its check-in pass."
          >
            <UButton
              size="lg"
              to="/dev/design"
            >
              Find a seat
            </UButton>
          </EmptyState>
          <ErrorState message="The service is temporarily unavailable. Please try again." />
          <LoadingRows :rows="2" />
        </div>
      </div>
    </section>

    <section class="mt-12 border-t border-default pt-6">
      <SectionHeading title="Dock">
        <UButton
          color="neutral"
          variant="outline"
          @click="dock = !dock"
        >
          {{ dock ? 'Hide dock' : 'Show dock' }}
        </UButton>
      </SectionHeading>
      <ListPager
        class="mt-6"
        :page="2"
        :limit="20"
        :total="142"
        size="lg"
      />
    </section>

    <MemberDock :show="dock">
      <template #summary>
        <p class="font-mono text-lg font-medium tracking-[-0.02em] md:text-xl">
          {{ selected.join(', ') || '—' }}
        </p>
        <p class="mt-0.5 text-xs text-[#A3A3A3] md:text-[0.8125rem]">
          Sat 5 Dec · 14:00–16:00 · 2 hours
        </p>
      </template>
      <template #facts>
        <span class="inline-flex items-center gap-2"><UIcon
          name="i-lucide-qr-code"
          class="size-3.5"
        />Check in 13:45–14:15 with your phone</span>
        <span class="inline-flex items-center gap-2"><UIcon
          name="i-lucide-calendar"
          class="size-3.5"
        />Free to change or cancel until 13:30</span>
      </template>
      <template #action>
        <UButton
          size="xl"
          class="bg-white text-ink hover:bg-white/90 active:bg-white/85"
          trailing-icon="i-lucide-arrow-right"
        >
          <span class="md:hidden">Reserve</span><span class="hidden md:inline">Reserve {{ selected.length }} seats</span>
        </UButton>
      </template>
    </MemberDock>
  </div>
</template>
