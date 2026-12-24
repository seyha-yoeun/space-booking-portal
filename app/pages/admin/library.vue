<script setup lang="ts">
/**
 * Library sync: pull one place from the library system (LMS) now, with
 * POST /admin/integrations/library/places/:lmsPlaceId/resync. Results of this
 * session are kept (not stored anywhere else).
 */
import { z } from 'zod'
import type { FormSubmitEvent } from '@nuxt/ui'
import type { LibraryResyncResponse } from '#shared/types/api'
import { api } from '~/api'
import type { ResyncEntry } from '~/components/admin/catalog/ResyncResult.vue'
import { OUTCOME_WORD } from '~/components/admin/catalog/ResyncResult.vue'

definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Library sync' })

/** LMS ids: LMS_ID_PATTERN in src/integrations/library/library.constants.ts. */
const schema = z.object({
  lmsId: z.string().trim().min(1, 'Enter the LMS place id').regex(/^[0-9A-Za-z_-]{1,64}$/, 'Use up to 64 letters, digits, - and _'),
})

const state = reactive({ lmsId: '' })
const entries = useState<ResyncEntry[]>('admin-library-resyncs', () => [])
const latest = computed(() => entries.value[0] ?? null)
const { busy, run } = useAction()

function toEntry(lmsId: string, outcome: { ok: LibraryResyncResponse } | { error: unknown }): ResyncEntry {
  const base = { id: `${Date.now()}-${entries.value.length}`, lmsId, at: new Date().toISOString() }
  if ('ok' in outcome) return { ...base, outcome: outcome.ok.result, code: outcome.ok.code, cancelledBookings: outcome.ok.cancelledBookings }
  const e = outcome.error
  if (isApiError(e) && e.statusCode === 404) return { ...base, outcome: 'missing', message: e.message }
  if (isApiError(e) && e.statusCode === 503) return { ...base, outcome: 'unconfigured' }
  return { ...base, outcome: 'failed', message: errorMessage(e) }
}

async function resync(e: FormSubmitEvent<z.output<typeof schema>>) {
  const lmsId = e.data.lmsId
  // Every answer, including 404 and 503, is a result to show here rather than a toast.
  const outcome = await run(async () => {
    try {
      return { ok: await api.admin.library.resync(lmsId) }
    }
    catch (error) {
      return { error }
    }
  })
  if (outcome) entries.value = [toEntry(lmsId, outcome), ...entries.value].slice(0, 20)
}

const markTone = (o: ResyncEntry['outcome']): StateTone => (o === 'applied' ? 'active' : o === 'stale' ? 'ended' : o === 'rejected' ? 'missed' : 'overdue')
const timeOf = (iso: string) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(iso))
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Library sync" />

      <div class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto w-full max-w-3xl px-4 pt-6 pb-12 sm:px-6">
          <p class="max-w-2xl text-sm leading-6 text-toned">
            Places run by the library system (LMS) update themselves when it sends changes. If one looks out of date,
            for example after a missed update, pull it from the library system now and apply it.
          </p>

          <PropertyList
            class="mt-5 border-y border-default py-2"
            label-width="120px"
          >
            <PropertyRow label="Library sets">
              Name, address, location, time zone, opening hours, closures, areas and seats
            </PropertyRow>
            <PropertyRow label="Staff keep">
              Booking rules, and whether the place is active
            </PropertyRow>
            <PropertyRow label="Bookings">
              Reserved bookings that no longer fit (removed seat, new hours) are cancelled, and members are alerted
            </PropertyRow>
            <PropertyRow label="New places">
              Arrive inactive, with default booking rules, until staff activate them
            </PropertyRow>
          </PropertyList>

          <UForm
            :schema="schema"
            :state="state"
            :disabled="busy"
            class="mt-7 flex flex-wrap items-start gap-2"
            @submit="resync"
          >
            <UFormField
              label="LMS place id"
              name="lmsId"
              help="The place’s id in the library system, not in Space Booking."
              class="w-full max-w-xs"
            >
              <UInput
                v-model="state.lmsId"
                maxlength="64"
                placeholder="12"
                autocomplete="off"
                spellcheck="false"
                class="w-full font-mono"
              />
            </UFormField>
            <UButton
              type="submit"
              icon="i-lucide-refresh-cw"
              :loading="busy"
              class="sm:mt-[23px]"
            >
              Resync now
            </UButton>
          </UForm>

          <AdminCatalogResyncResult
            v-if="latest"
            :key="latest.id"
            :entry="latest"
            class="mt-6"
          />

          <section
            v-if="entries.length"
            class="mt-8"
          >
            <div class="flex items-center justify-between">
              <h2 class="font-semibold text-highlighted">
                This session
              </h2>
              <UButton
                color="neutral"
                variant="ghost"
                size="xs"
                @click="entries = []"
              >
                Clear
              </UButton>
            </div>
            <p class="mt-0.5 text-xs text-muted">
              Kept until you close or reload the console.
            </p>
            <ul class="mt-3 border-t border-default">
              <li
                v-for="e in entries"
                :key="e.id"
                class="grid min-h-[38px] grid-cols-[14px_64px_minmax(0,72px)_minmax(0,1fr)] items-center gap-x-3 border-b border-default text-toned sm:grid-cols-[14px_72px_96px_minmax(0,1fr)]"
              >
                <StatusMark
                  :tone="markTone(e.outcome)"
                  :mark="e.outcome === 'stale' ? 'check' : 'dot'"
                />
                <time
                  :datetime="e.at"
                  class="font-mono text-[12.5px] text-muted"
                >{{ timeOf(e.at) }}</time>
                <span class="truncate font-mono font-medium text-highlighted">{{ e.lmsId }}</span>
                <span class="truncate">
                  {{ OUTCOME_WORD[e.outcome] }}<template v-if="e.code"> · <span class="font-mono text-xs">{{ e.code }}</span></template><template v-if="e.outcome === 'applied'"> · {{ e.cancelledBookings ?? 0 }} cancelled</template>
                </span>
              </li>
            </ul>
          </section>
        </div>
      </div>
    </section>
  </div>
</template>
