<script setup lang="ts">
/** The facts row under the plan: opening hours, the check-in rules, upcoming closures. */
import type { PlaceDetailResponse } from '#shared/types/api'
import { CHECKIN_EARLY_MINUTES } from '#shared/domain'
import { dayWords, durationWords, policyOf, weekHours } from './-format'

const props = defineProps<{ place: PlaceDetailResponse }>()

// Only "today" in the hours moves with time: a minute clock of its own, and the rows stay put between days.
const now = useNow(60_000)
const hours = useStableComputed(() => weekHours(props.place, now.value))
const policy = computed(() => policyOf(props.place))
const closures = computed(() => props.place.closures.slice(0, 5))
</script>

<template>
  <div
    class="grid border-t border-default text-[0.8125rem] leading-[21px] text-toned"
    :class="closures.length ? 'md:grid-cols-[1.1fr_1fr_1fr]' : 'md:grid-cols-[1.1fr_2fr]'"
  >
    <section class="py-4 md:py-0 md:pt-[18px] md:pr-6">
      <h3 class="mb-1.5 font-semibold text-highlighted">
        Opening hours
      </h3>
      <dl>
        <div
          v-for="r in hours"
          :key="r.label"
          class="flex max-w-[260px] justify-between gap-4"
          :class="r.today ? 'font-medium text-highlighted' : ''"
        >
          <dt>
            {{ r.label }}<span
              v-if="r.today"
              class="sr-only"
            > (today)</span>
          </dt>
          <dd>
            <template v-if="!r.open">
              Closed
            </template>
            <template v-else-if="r.allDay">
              Open 24 hours
            </template>
            <template v-else>
              <span class="font-mono">{{ r.open }}–{{ r.close }}</span><span
                v-if="r.nextDay"
                class="text-muted"
              > next day</span>
            </template>
          </dd>
        </div>
      </dl>
    </section>

    <section class="border-t border-default py-4 md:border-t-0 md:border-l md:py-0 md:pt-[18px] md:pr-6 md:pl-6">
      <h3 class="mb-1.5 font-semibold text-highlighted">
        Before you go
      </h3>
      <p class="max-w-[46ch]">
        Check in with your phone from {{ CHECKIN_EARLY_MINUTES }} min before your start. If you haven’t
        checked in {{ policy.checkinGraceMinutes }} min after the start, the seat is released.
      </p>
      <p class="mt-1.5 max-w-[46ch]">
        Book {{ durationWords(policy.minMinutes) }} to {{ durationWords(policy.maxMinutes) }}, up to
        {{ policy.maxAdvanceDays }} days ahead. Change or cancel until {{ policy.modifyCutoffMinutes }} min before.
      </p>
    </section>

    <section
      v-if="closures.length"
      class="border-t border-default py-4 md:border-t-0 md:border-l md:py-0 md:pt-[18px] md:pl-6"
    >
      <h3 class="mb-1.5 font-semibold text-highlighted">
        Closed
      </h3>
      <dl>
        <div
          v-for="c in closures"
          :key="c.date"
          class="grid max-w-[300px] grid-cols-[6.5rem_1fr] gap-4"
        >
          <dt>{{ dayWords(c.date).short }}</dt>
          <dd class="text-right">
            {{ c.reason ?? 'Closed' }}
          </dd>
        </div>
      </dl>
    </section>
  </div>
</template>
