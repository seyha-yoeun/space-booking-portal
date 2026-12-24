<script lang="ts">
/** One library resync attempt, as kept for this session. */
export interface ResyncEntry {
  id: string
  lmsId: string
  at: string
  outcome: 'applied' | 'stale' | 'rejected' | 'missing' | 'unconfigured' | 'failed'
  code?: string
  cancelledBookings?: number
  message?: string
}

/** place.sync_rejected codes (src/messaging/contract/types.ts), said for staff. */
const REJECTION: Record<string, string> = {
  INVALID_TIMEZONE: 'The library system sent a time zone that doesn’t exist.',
  INVALID_OPENING_HOURS: 'Its opening hours list a weekday twice or close before they open.',
  INVALID_CLOSURES: 'Its closures have an invalid or repeated date.',
  SEAT_LABEL_CONFLICT: 'A seat label is used twice, or by a seat staff added here before the library system took over.',
  AREA_NAME_CONFLICT: 'An area name is used twice, or by an area staff added here before the library system took over.',
  DUPLICATE_ID: 'The same seat or area id is listed twice.',
  UNKNOWN_AREA: 'A seat points to an area that isn’t in the data.',
  LIMIT_EXCEEDED: 'The place has more areas or seats than Space Booking accepts.',
  OTHER: 'Refused for another reason, for example the place was deleted in Space Booking.',
}

export function describe(e: ResyncEntry): { title: string, body: string, tone: StateTone, icon: string } {
  switch (e.outcome) {
    case 'applied': {
      const n = e.cancelledBookings ?? 0
      return {
        title: `Place ${e.lmsId} is up to date`,
        body: n
          ? `The latest data was applied. ${n} reserved ${n === 1 ? 'booking no longer fit and was' : 'bookings no longer fit and were'} cancelled; those members were alerted.`
          : 'The latest data was applied. No booking had to be cancelled. A place new to Space Booking arrives inactive: check its booking rules, then activate it.',
        tone: 'active',
        icon: 'i-lucide-circle-check',
      }
    }
    case 'stale':
      return { title: `Place ${e.lmsId} was already up to date`, body: 'Space Booking already has this revision or a newer one, so nothing changed.', tone: 'ended', icon: 'i-lucide-check' }
    case 'rejected':
      return {
        title: `Place ${e.lmsId} was refused`,
        body: `${e.code ? `${REJECTION[e.code] ?? 'The data breaks a Space Booking rule.'} ` : ''}Nothing changed here; the library system was told why.`,
        tone: 'missed',
        icon: 'i-lucide-octagon-alert',
      }
    case 'missing':
      return { title: `The library system has no place ${e.lmsId}`, body: 'Check the id: it’s the place id in the library system, not the Space Booking one.', tone: 'overdue', icon: 'i-lucide-search-x' }
    case 'unconfigured':
      return { title: 'Library integration isn’t configured on this server', body: 'The server has no library system address (LMS_BASE_URL). Ask whoever runs the server to set it up.', tone: 'overdue', icon: 'i-lucide-plug-zap' }
    default:
      return { title: `Couldn’t resync place ${e.lmsId}`, body: e.message ?? 'Try again in a moment.', tone: 'overdue', icon: 'i-lucide-circle-alert' }
  }
}

export const OUTCOME_WORD: Record<ResyncEntry['outcome'], string> = {
  applied: 'Applied',
  stale: 'Already up to date',
  rejected: 'Refused',
  missing: 'No such place',
  unconfigured: 'Not configured',
  failed: 'Failed',
}
</script>

<script setup lang="ts">
/** The latest resync, explained. */
const props = defineProps<{ entry: ResyncEntry }>()
const text = computed(() => describe(props.entry))
</script>

<template>
  <InlineAlert
    :tone="text.tone"
    :icon="text.icon"
    :title="text.title"
  >
    {{ text.body }}
    <span
      v-if="entry.code"
      class="mt-1.5 block font-mono text-xs text-muted"
    >{{ entry.code }}</span>
  </InlineAlert>
</template>
