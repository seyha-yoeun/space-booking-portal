<script setup lang="ts">
import { api } from '~/api'

/** GET /users/me/summary as a hairline stat row (no cards): bookings, hours, no-shows, favourite place. */
const props = withDefaults(defineProps<{ dense?: boolean }>(), { dense: false })

const { data, error, pending, refresh } = useLoader(() => api.me.summary(), { revalidateOnActivate: true })

const hours = computed(() => {
  const h = data.value?.hoursBooked ?? 0
  return Number.isInteger(h) ? String(h) : h.toFixed(1)
})
const breakdown = computed(() => {
  const s = data.value
  if (!s) return ''
  return [
    s.upcoming && `${s.upcoming} upcoming`,
    s.active && `${s.active} in use`,
    s.completed && `${s.completed} completed`,
    s.cancelled && `${s.cancelled} cancelled`,
  ].filter(Boolean).join(' · ')
})
const value = computed(() => (props.dense ? 'text-xl font-semibold tracking-[-0.02em]' : 'text-[1.75rem] leading-8 font-semibold tracking-[-0.03em]'))
/** Hairlines: between the 2 × 2 cells on a phone, between the 4 columns from md. */
const cell = 'border-default py-4 max-md:odd:border-r max-md:odd:pr-4 max-md:even:pl-4 max-md:[&:nth-child(-n+2)]:border-b md:border-l md:px-5 md:first:border-l-0 md:first:pl-0'
</script>

<template>
  <div>
    <div
      v-if="pending && !data"
      class="grid grid-cols-2 border-y border-default md:grid-cols-4"
      aria-busy="true"
    >
      <span class="sr-only">Loading…</span>
      <div
        v-for="i in 4"
        :key="i"
        :class="cell"
      >
        <USkeleton class="h-3 w-16" />
        <USkeleton class="mt-2.5 h-7 w-12" />
      </div>
    </div>
    <ErrorState
      v-else-if="error && !data"
      title="Couldn’t load your booking summary"
      :message="error"
      compact
      :retrying="pending"
      @retry="refresh"
    />
    <template v-else-if="data">
      <dl class="grid grid-cols-2 border-y border-default md:grid-cols-4">
        <div :class="cell">
          <dt class="text-caption text-muted">
            Bookings
          </dt>
          <dd
            class="num mt-1.5 text-highlighted"
            :class="value"
          >
            {{ data.total }}
          </dd>
          <dd
            v-if="breakdown"
            class="mt-1 text-xs text-muted"
          >
            {{ breakdown }}
          </dd>
        </div>
        <div :class="cell">
          <dt class="text-caption text-muted">
            Hours booked
          </dt>
          <dd
            class="num mt-1.5 text-highlighted"
            :class="value"
          >
            {{ hours }}
          </dd>
          <dd class="mt-1 text-xs text-muted">
            From completed bookings
          </dd>
        </div>
        <div :class="cell">
          <dt class="text-caption text-muted">
            No-shows
          </dt>
          <dd
            class="num mt-1.5"
            :class="[value, data.expired ? TONE.missed.text : 'text-highlighted']"
          >
            {{ data.expired }}
          </dd>
          <dd class="mt-1 text-xs text-muted">
            {{ data.expired ? 'Not checked in within the grace period' : 'Every booking checked in' }}
          </dd>
        </div>
        <div :class="cell">
          <dt class="text-caption text-muted">
            Favourite place
          </dt>
          <template v-if="data.favouritePlace">
            <dd
              class="mt-1.5 font-medium text-highlighted"
              :class="dense ? '' : 'text-[0.9375rem] leading-6'"
            >
              <NuxtLink
                :to="`/places/${data.favouritePlace.id}`"
                class="underline-offset-4 hover:underline"
              >
                {{ data.favouritePlace.name }}
              </NuxtLink>
            </dd>
            <dd class="mt-1 text-xs text-muted">
              {{ data.favouritePlace.bookings }} {{ data.favouritePlace.bookings === 1 ? 'booking' : 'bookings' }}
            </dd>
          </template>
          <dd
            v-else
            class="mt-1.5 text-muted"
          >
            None yet
          </dd>
        </div>
      </dl>
      <NuxtLink
        to="/bookings"
        class="mt-4 inline-flex items-center gap-1 text-sm font-medium text-highlighted underline-offset-4 hover:underline"
      >
        See your bookings <UIcon
          name="i-lucide-arrow-right"
          class="size-4"
        />
      </NuxtLink>
    </template>
  </div>
</template>
