<script setup lang="ts">
/**
 * Panel tab: booking events by or about the account (GET /admin/users/:id/activity).
 * Times are shown in each place's timezone (looked up from GET /places by name;
 * the activity item carries only the place name).
 */
import type { ActivityItem } from '#shared/types/api'
import { api } from '~/api'

const props = defineProps<{ userId: string, name: string, version: number }>()

const LIMIT = 20
const page = ref(1)
watch(() => props.userId, () => (page.value = 1))

const { data, error, pending, refresh } = useLoader(
  () => api.admin.users.activity(props.userId, { page: page.value, limit: LIMIT }),
  { watch: [() => props.userId, () => props.version, page] },
)

// Place timezones, best effort: an unknown place falls back to the viewer's zone.
const zones = useLoader(() => api.places.list({ limit: 100 }))
const zoneByName = computed(() => new Map((zones.data.value?.items ?? []).map(p => [p.name, p.timezone])))

/** Consecutive events in the same timezone share one trail (usually all of them). */
const groups = computed(() => {
  const out: { zone: string | undefined, items: (ActivityItem & { icon: string, at: string })[] }[] = []
  for (const a of data.value?.items ?? []) {
    const zone = zoneByName.value.get(a.placeName)
    const item = { ...a, icon: EVENT_TYPE[a.type].icon, at: a.createdAt }
    const last = out[out.length - 1]
    if (last && last.zone === zone) last.items.push(item)
    else out.push({ zone, items: [item] })
  }
  return out
})

function who(a: ActivityItem): string {
  if (a.actor === 'SELF') return props.name
  if (a.actor === 'OTHER_USER') return 'Staff'
  return ACTOR[a.actor]
}
</script>

<template>
  <div>
    <LoadingRows
      v-if="pending && !data"
      variant="console"
      :rows="5"
    />
    <ErrorState
      v-else-if="error"
      compact
      :message="error"
      :retrying="pending"
      @retry="refresh"
    />
    <EmptyState
      v-else-if="data && !data.items.length"
      compact
      icon="i-lucide-history"
      title="No booking activity"
      description="Bookings, check-ins and cancellations by or for this account show up here."
    />
    <template v-else-if="data">
      <div class="border-t border-default px-5 pt-4">
        <ActivityTimeline
          v-for="(group, gi) in groups"
          :key="gi"
          :items="group.items"
          :timezone="group.zone"
        >
          <template #default="{ item }">
            <template v-if="item.actor === 'SYSTEM'">
              <NuxtLink
                :to="`/admin/bookings?id=${item.bookingId}`"
                class="font-mono font-medium text-highlighted underline-offset-2 hover:underline"
              >{{ item.seatLabel }}</NuxtLink> {{ EVENT_TYPE[item.type].label.toLowerCase() }} automatically
            </template>
            <template v-else>
              <b>{{ who(item) }}</b> {{ EVENT_TYPE[item.type].verb }} <NuxtLink
                :to="`/admin/bookings?id=${item.bookingId}`"
                class="font-mono font-medium text-highlighted underline-offset-2 hover:underline"
              >{{ item.seatLabel }}</NuxtLink>
              <span
                v-if="!item.ownBooking"
                class="text-muted"
              > (someone else’s booking)</span>
            </template>
            <span class="text-muted"> · {{ item.placeName }}</span>
          </template>
        </ActivityTimeline>
      </div>
      <ListPager
        class="px-5 py-2"
        :page="data.page"
        :limit="data.limit"
        :total="data.total"
        @update:page="page = $event"
      />
    </template>
  </div>
</template>
