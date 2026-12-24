<script lang="ts">
import type { BookingPolicy, PlaceDetailResponse } from '#shared/types/api'
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import { DEFAULT_POLICY } from '#shared/domain'
import { api } from '~/api'

/** One rule: label, unit, help and the limits of BookingPolicyDto (src/places/dto/booking-policy.dto.ts). */
interface Rule { key: keyof BookingPolicy, label: string, unit: string, help: string, min: number, max: number }
interface RuleGroup { title: string, rules: Rule[] }

export const RULE_GROUPS: RuleGroup[] = [
  {
    title: 'Booking length',
    rules: [
      { key: 'slotMinutes', label: 'Time step', unit: 'min', min: 1, max: 240, help: 'Bookings start and end on this grid, in the place’s time zone (15 → 14:00, 14:15…).' },
      { key: 'minMinutes', label: 'Shortest booking', unit: 'min', min: 1, max: 1440, help: 'Members can’t book less than this.' },
      { key: 'maxMinutes', label: 'Longest booking', unit: 'min', min: 1, max: 1440, help: 'Including extensions. At least the shortest booking.' },
    ],
  },
  {
    title: 'Limits',
    rules: [
      { key: 'maxAdvanceDays', label: 'Book ahead', unit: 'days', min: 0, max: 365, help: 'How far ahead members can book. 0 means today only.' },
      { key: 'maxActivePerUser', label: 'Active bookings per member', unit: 'bookings', min: 1, max: 20, help: 'Reserved or checked-in bookings a member can hold here at once.' },
      { key: 'maxExtensions', label: 'Extensions', unit: 'times', min: 0, max: 10, help: 'How often a member can extend one booking.' },
      { key: 'modifyCutoffMinutes', label: 'Change and cancel until', unit: 'min before', min: 0, max: 1440, help: 'Members can change or cancel up to this long before the start.' },
    ],
  },
  {
    title: 'Check-in and checkout',
    rules: [
      { key: 'checkinGraceMinutes', label: 'Check-in grace', unit: 'min after start', min: 0, max: 240, help: 'Not checked in by then: the booking becomes a no-show and the seat is released.' },
      { key: 'checkoutReminderMinutes', label: 'Checkout reminder', unit: 'min before end', min: 0, max: 240, help: 'When members get the “Your booking ends soon” alert.' },
      { key: 'overdueAlertMinutes', label: 'Overdue after', unit: 'min after end', min: 0, max: 240, help: 'Still checked in by then: marked checkout overdue and the member is alerted.' },
    ],
  },
]

const RULES = RULE_GROUPS.flatMap(g => g.rules)

const intField = (r: Rule) => z.number({ error: 'Enter a whole number' }).int('Enter a whole number').min(r.min, `At least ${r.min}`).max(r.max, `At most ${r.max}`)

export const policySchema = z.object(Object.fromEntries(RULES.map(r => [r.key, intField(r)])) as Record<keyof BookingPolicy, z.ZodNumber>)
  .refine(p => p.maxMinutes >= p.minMinutes, { path: ['maxMinutes'], message: 'Must be at least the shortest booking' })
</script>

<script setup lang="ts">
/**
 * The place's booking rules (bookingPolicy), saved with PATCH /admin/places/:id.
 * The API merges the policy, so only changed rules are sent. Saving cancels nothing.
 */

const props = defineProps<{ place: PlaceDetailResponse }>()
const emit = defineEmits<{ saved: [place: PlaceDetailResponse] }>()
const dirty = defineModel<boolean>('dirty', { default: false })

const formId = useId()
const { busy, run } = useAction()

const current = computed<BookingPolicy>(() => props.place.bookingPolicy ?? DEFAULT_POLICY)
const state = reactive<Record<keyof BookingPolicy, number | undefined>>({ ...current.value })

function reset() {
  Object.assign(state, current.value)
}
watch(current, reset)
watchEffect(() => (dirty.value = RULES.some(r => state[r.key] !== current.value[r.key])))

async function submit(e: FormSubmitEvent<BookingPolicy>) {
  const patch: Partial<BookingPolicy> = {}
  for (const r of RULES) if (props.place.bookingPolicy === null || e.data[r.key] !== current.value[r.key]) patch[r.key] = e.data[r.key]
  if (!Object.keys(patch).length) return
  const place = await run(() => api.admin.places.update(props.place.id, { bookingPolicy: patch }), {
    success: 'Booking rules saved',
    error: 'Couldn’t save the booking rules',
  })
  if (place) emit('saved', place)
}
</script>

<template>
  <UForm
    :id="formId"
    :schema="policySchema"
    :state="state"
    :disabled="busy"
    class="flex min-h-full flex-col"
    @submit="submit"
  >
    <div class="mx-auto w-full max-w-3xl flex-1 px-4 pt-5 pb-10 sm:px-6">
      <InlineAlert
        v-if="!place.bookingPolicy"
        tone="ended"
        icon="i-lucide-info"
        title="This place has no booking rules yet"
        class="mb-6"
      >
        The defaults below apply. Saving stores them for this place.
      </InlineAlert>
      <p class="text-xs leading-5 text-muted">
        Saving doesn’t cancel any booking. Lengths and limits are checked when members book, change or extend;
        the check-in and checkout timings apply to every booking from then on.
      </p>

      <section
        v-for="group in RULE_GROUPS"
        :key="group.title"
        class="mt-6"
      >
        <h2 class="font-semibold text-highlighted">
          {{ group.title }}
        </h2>
        <ul class="mt-2 divide-y divide-default border-y border-default">
          <li
            v-for="rule in group.rules"
            :key="rule.key"
            class="grid gap-x-6 gap-y-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto]"
          >
            <div class="min-w-0">
              <label
                :for="`${formId}-${rule.key}`"
                class="font-medium text-highlighted"
              >{{ rule.label }}</label>
              <p class="mt-0.5 text-xs leading-[18px] text-muted">
                {{ rule.help }} <span class="num whitespace-nowrap">{{ rule.min }}–{{ rule.max }}.</span>
              </p>
            </div>
            <UFormField
              :name="rule.key"
              :ui="{ error: 'mt-1 sm:text-right' }"
            >
              <div class="flex items-center gap-2 sm:justify-end">
                <UInputNumber
                  :id="`${formId}-${rule.key}`"
                  v-model="state[rule.key]"
                  :min="rule.min"
                  :max="rule.max"
                  :step="1"
                  size="md"
                  class="w-28"
                  :ui="{ base: 'font-mono' }"
                />
                <span class="w-28 text-xs text-muted">{{ rule.unit }}</span>
              </div>
            </UFormField>
          </li>
        </ul>
      </section>
    </div>

    <AdminCatalogSaveBar
      :dirty="dirty || !place.bookingPolicy"
      :busy="busy"
      :form="formId"
      save-label="Save rules"
      note="Only changed rules are sent"
      @discard="reset"
    />
  </UForm>
</template>
