<script setup lang="ts">
/**
 * Alerts: what the member was sent about their bookings (Telegram, email) and
 * the activity on their bookings. Newest first, paginated. Suggests linking
 * Telegram when it isn't.
 */
import type { ActivityItem, NotificationResponse, PageResponse } from '#shared/types/api'
import { api } from '~/api'
import { mergeActivity } from '~/components/bookings/-booking'

definePageMeta({ access: 'member' })
useHead({ title: 'Alerts' })

type Tab = 'alerts' | 'activity'
const LIMIT = 20

const route = useRoute()
const router = useRouter()
const now = useNow(60_000)

const tab = computed<Tab>({
  get: () => (route.query.tab === 'activity' ? 'activity' : 'alerts'),
  set: value => void router.replace({ query: { ...route.query, tab: value === 'alerts' ? undefined : value, page: undefined } }),
})
const page = computed(() => Math.max(1, Math.floor(Number(route.query.page)) || 1))
function setPage(value: number) {
  void router.replace({ query: { ...route.query, page: value > 1 ? String(value) : undefined } })
}

const tabs = [
  { label: 'Alerts', value: 'alerts' },
  { label: 'Activity', value: 'activity' },
]

type Loaded
  = | { tab: 'alerts', page: PageResponse<NotificationResponse> }
    | { tab: 'activity', page: PageResponse<ActivityItem> }

const { data, error, pending, refresh } = useLoader<Loaded>(async () => {
  const query = { page: page.value, limit: LIMIT }
  return tab.value === 'activity'
    ? { tab: 'activity', page: await api.me.activity(query) }
    : { tab: 'alerts', page: await api.me.notifications(query) }
}, { watch: [tab, page] })

const current = computed(() => (data.value?.tab === tab.value ? data.value : null))
const activity = computed(() => (current.value?.tab === 'activity' ? mergeActivity(current.value.page.items) : []))

// The prompt is a suggestion; if the status can't be read, it simply isn't shown.
const telegram = useLoader(() => api.telegram.status())
const suggestTelegram = computed(() => telegram.data.value?.linked === false)
</script>

<template>
  <div class="max-w-[760px]">
    <PageHeader title="Alerts" />

    <UTabs
      v-model="tab"
      :items="tabs"
      :content="false"
      variant="link"
      color="neutral"
      class="mt-5 md:mt-8"
      :ui="{ list: 'border-b border-default p-0 gap-6', trigger: 'px-0 py-2.5 text-[0.9375rem]', indicator: 'bottom-0 h-0.5 bg-inverted' }"
    />

    <AlertsTelegramPrompt v-if="suggestTelegram && tab === 'alerts'" />

    <section
      :aria-label="tab === 'activity' ? 'Activity on your bookings' : 'Your alerts'"
      :aria-busy="pending"
    >
      <ErrorState
        v-if="error && !current"
        :message="error"
        :retrying="pending"
        @retry="refresh"
      />
      <AlertsRowSkeleton v-else-if="!current" />
      <template v-else-if="current.page.items.length">
        <ul v-if="current.tab === 'alerts'">
          <li
            v-for="item in current.page.items"
            :key="item.id"
          >
            <AlertsNotificationRow
              :item="item"
              :now="now"
            />
          </li>
        </ul>
        <ul v-else>
          <li
            v-for="entry in activity"
            :key="entry.id"
          >
            <AlertsActivityRow
              :item="entry.item"
              :labels="entry.labels"
              :now="now"
            />
          </li>
        </ul>
        <ListPager
          class="mt-4"
          size="lg"
          :page="current.page.page"
          :limit="current.page.limit"
          :total="current.page.total"
          @update:page="setPage"
        />
      </template>
      <EmptyState
        v-else-if="current.tab === 'alerts'"
        icon="i-lucide-bell"
        title="No alerts yet"
        description="Booking confirmations, check-in reminders and changes will be listed here."
      />
      <EmptyState
        v-else
        icon="i-lucide-history"
        title="No activity yet"
        description="When you book, change, check in or cancel, it shows up here."
      />
    </section>
  </div>
</template>
