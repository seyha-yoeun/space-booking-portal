<script setup lang="ts">
/**
 * Alerts: what the member was sent about their bookings (Telegram, email) and
 * the activity on their bookings, grouped by day under sticky headings.
 * Alerts can be filtered (?filter=); both lists grow with "Load more".
 * Opening the page marks alerts as seen for the bell menu. Kept alive between
 * tabs; coming back refreshes quietly, without skeletons.
 */
import type { ActivityItem, NotificationResponse } from '#shared/types/api'
import { api } from '~/api'
import { mergeActivity } from '~/components/bookings/-booking'
import type { AlertFilter } from '~/components/alerts/-alerts'
import { ALERT_FILTERS, groupAlerts, groupByDay, isUnread, isUpcoming, matchesFilter, parseFilter, useAlertsSeen } from '~/components/alerts/-alerts'
import { useFeed } from '~/components/alerts/-feed'

definePageMeta({ access: 'member', keepalive: true, scrollToTop: false })
useTabScroll()
useHead({ title: 'Alerts' })

type Tab = 'alerts' | 'activity'
const parseTab = (value: unknown): Tab => (value === 'activity' ? 'activity' : 'alerts')

const route = useRoute()
const router = useRouter()
const now = useNow(60_000)
const { seenAt, markSeen } = useAlertsSeen()

// While the page is kept alive behind another route, that route's query must not leak in.
const tab = ref<Tab>(parseTab(route.query.tab))
const filter = ref<AlertFilter>(parseFilter(route.query.filter))
watch(() => route.query, (q) => {
  if (route.path !== '/alerts') return
  tab.value = parseTab(q.tab)
  filter.value = parseFilter(q.filter)
})

function setTab(value: string | number) {
  const next = parseTab(value)
  void router.replace({ query: { ...route.query, tab: next === 'alerts' ? undefined : next, filter: undefined } })
}
function setFilter(value: AlertFilter) {
  void router.replace({ query: { ...route.query, filter: value === 'all' ? undefined : value } })
}

const tabs = [
  { label: 'Alerts', value: 'alerts' },
  { label: 'Activity', value: 'activity' },
]

const alerts = useFeed<NotificationResponse>((page, limit) => api.me.notifications({ page, limit }))
const activity = useFeed<ActivityItem>((page, limit) => api.me.activity({ page, limit }))
const feed = computed(() => (tab.value === 'activity' ? activity : alerts))

watch(tab, (value) => {
  const f = value === 'activity' ? activity : alerts
  if (!f.loaded.value && !f.pending.value) void f.refresh()
}, { immediate: true })

const alertGroups = computed(() => groupAlerts(alerts.items.value.filter(n => matchesFilter(n, filter.value)), now.value))
const activityGroups = computed(() => groupByDay(mergeActivity(activity.items.value), e => e.at, now.value))
const filterMeta = computed(() => ALERT_FILTERS.find(f => f.value === filter.value) ?? ALERT_FILTERS[0]!)

/** Rows newer than the last visit keep their marker while the member is here. */
const seenBefore = ref(seenAt.value)
markSeen()

let firstActivation = true
onActivated(() => {
  if (firstActivation) {
    firstActivation = false
    return
  }
  seenBefore.value = seenAt.value
  markSeen()
  void feed.value.refresh()
  const other = feed.value === alerts ? activity : alerts
  if (other.loaded.value) void other.refresh()
  void telegram.refresh()
})

// The prompt is a suggestion; if the status can't be read, it simply isn't shown.
const telegram = useLoader(() => api.telegram.status())
const suggestTelegram = computed(() => telegram.data.value?.linked === false)
</script>

<template>
  <div class="max-w-[760px]">
    <div class="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-8">
      <PageHeader title="Alerts">
        <template #meta>
          Reminders and booking activity.
        </template>
      </PageHeader>
      <UTabs
        :model-value="tab"
        :items="tabs"
        :content="false"
        variant="pill"
        color="neutral"
        class="w-full flex-none md:w-auto"
        :ui="{
          list: 'w-full rounded-lg bg-elevated p-0.5 md:w-auto',
          indicator: 'rounded-md bg-default shadow-none ring ring-accented dark:bg-accented',
          trigger: 'h-9 flex-1 px-4 text-[0.8125rem] data-[state=active]:text-highlighted data-[state=inactive]:text-muted hover:data-[state=inactive]:text-default md:flex-none',
        }"
        @update:model-value="setTab"
      />
    </div>

    <div
      v-if="tab === 'alerts'"
      class="mt-6 flex flex-col gap-4 md:mt-8"
    >
      <AlertsTelegramPrompt v-if="suggestTelegram" />
      <AlertsFilterChips
        v-if="!alerts.loaded.value || alerts.items.value.length"
        :model-value="filter"
        @update:model-value="setFilter"
      />
    </div>

    <section
      :aria-label="tab === 'activity' ? 'Activity on your bookings' : 'Your alerts'"
      :aria-busy="feed.pending.value"
      :class="tab === 'activity' && 'mt-4 md:mt-6'"
    >
      <ErrorState
        v-if="feed.error.value && !feed.loaded.value"
        :message="feed.error.value"
        :retrying="feed.pending.value"
        @retry="feed.refresh"
      />
      <AlertsRowSkeleton v-else-if="!feed.loaded.value" />

      <template v-else-if="tab === 'alerts'">
        <AlertsDayGroup
          v-for="group in alertGroups"
          :id="group.key"
          :key="group.key"
          :label="group.label"
        >
          <li
            v-for="item in group.items"
            :key="item.id"
          >
            <AlertsNotificationRow
              :item="item"
              :upcoming="isUpcoming(item, now)"
              :unread="isUnread(item, seenBefore, now)"
            />
          </li>
        </AlertsDayGroup>
        <EmptyState
          v-if="!alertGroups.length"
          :icon="filter === 'problems' ? 'i-lucide-circle-check' : 'i-lucide-bell'"
          :title="alerts.items.value.length ? filterMeta.empty : 'No alerts yet'"
          :description="!alerts.items.value.length
            ? 'Booking confirmations, check-in reminders and changes will be listed here.'
            : alerts.hasMore.value ? 'Nothing like that in your recent alerts.' : 'Nothing like that in your alerts.'"
        >
          <UButton
            v-if="filter !== 'all'"
            color="neutral"
            variant="outline"
            size="lg"
            label="Show all alerts"
            @click="setFilter('all')"
          />
        </EmptyState>
      </template>

      <template v-else>
        <AlertsDayGroup
          v-for="group in activityGroups"
          :id="`activity-${group.key}`"
          :key="group.key"
          :label="group.label"
        >
          <li
            v-for="entry in group.items"
            :key="entry.id"
          >
            <AlertsActivityRow
              :item="entry.item"
              :labels="entry.labels"
            />
          </li>
        </AlertsDayGroup>
        <EmptyState
          v-if="!activityGroups.length"
          icon="i-lucide-history"
          title="No activity yet"
          description="When you book, change, check in or cancel, it shows up here."
        />
      </template>

      <div
        v-if="feed.loaded.value && feed.items.value.length"
        class="mt-6 flex flex-col items-center gap-2 border-t border-default pt-6"
      >
        <template v-if="feed.hasMore.value">
          <UButton
            color="neutral"
            variant="outline"
            size="lg"
            :icon="feed.moreError.value ? 'i-lucide-rotate-ccw' : undefined"
            :label="feed.moreError.value ? 'Try again' : 'Load more'"
            :loading="feed.loadingMore.value"
            @click="feed.loadMore"
          />
          <p
            v-if="feed.moreError.value"
            role="alert"
            class="text-[0.8125rem] text-error"
          >
            {{ feed.moreError.value }}
          </p>
          <p
            v-else-if="tab === 'alerts'"
            class="num text-xs text-muted"
          >
            Showing {{ alerts.items.value.length }} of {{ alerts.total.value }}
          </p>
        </template>
        <p
          v-else
          class="text-xs text-muted"
        >
          {{ tab === 'activity' ? 'That’s all your activity.' : 'That’s all your alerts.' }}
        </p>
      </div>
    </section>
  </div>
</template>
