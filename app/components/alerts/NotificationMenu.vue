<script setup lang="ts">
/**
 * The header bell. A dot marks alerts that arrived since the member last opened
 * this menu or the alerts page; the menu lists the latest six with a link to
 * all of them. Loads when opened (kept 30 s) and checks every minute while the
 * tab is visible. Members only: renders nothing for staff.
 */
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import type { NotificationResponse } from '#shared/types/api'
import { api, errorMessage } from '~/api'
import { alertAt, isUnread, useAlertsSeen } from '~/components/alerts/-alerts'

const OPEN_CACHE_MS = 30_000
const POLL_MS = 60_000
/** Read more than shown: the list is ordered by when an alert was created, the menu by when it went out. */
const FETCH = 20
const SHOW = 6

const session = useSession()
const { seenAt, markSeen } = useAlertsSeen()
const now = useNow(30_000)
const visibility = useDocumentVisibility()

const open = ref(false)
const items = shallowRef<NotificationResponse[] | null>(null)
const error = ref<string | null>(null)
const loading = ref(false)
let fetchedAt = 0

async function load() {
  if (!session.isMember.value || loading.value) return
  loading.value = true
  error.value = null
  try {
    const res = await api.me.notifications({ page: 1, limit: FETCH })
    items.value = res.items
    fetchedAt = Date.now()
  }
  catch (e) {
    error.value = errorMessage(e)
  }
  finally {
    loading.value = false
  }
}

/** Delivered (or handled) alerts, latest first; scheduled reminders wait on the alerts page. */
const arrived = computed(() => (items.value ?? [])
  .filter(n => n.status !== 'PENDING')
  .sort((a, b) => alertAt(b).localeCompare(alertAt(a))))
const latest = computed(() => arrived.value.slice(0, SHOW))
const hasNew = computed(() => arrived.value.some(n => isUnread(n, seenAt.value, now.value)))

/** The seen mark as it was when the menu opened, so markers stay while it is open. */
const openedSeenAt = ref(0)
watch(open, (value) => {
  if (value) {
    openedSeenAt.value = seenAt.value
    if (Date.now() - fetchedAt > OPEN_CACHE_MS) void load()
  }
  markSeen()
})

onMounted(() => void load())
useIntervalFn(() => {
  if (visibility.value === 'visible') void load()
}, POLL_MS)
watch(visibility, (value) => {
  if (value === 'visible' && Date.now() - fetchedAt > POLL_MS) void load()
})
</script>

<template>
  <UPopover
    v-if="session.isMember.value"
    v-model:open="open"
    :content="{ align: 'end', side: 'bottom', sideOffset: 8, collisionPadding: 8 }"
    :ui="{ content: 'w-[calc(100vw-16px)] max-w-[380px] overflow-hidden p-0' }"
  >
    <UButton
      color="neutral"
      variant="ghost"
      icon="i-lucide-bell"
      square
      class="relative"
      :aria-label="hasNew ? 'Notifications, new alerts' : 'Notifications'"
    >
      <span
        v-if="hasNew"
        class="absolute top-1.5 right-1.5 size-2 rounded-full bg-inverted shadow-[0_0_0_2px_var(--ui-bg)]"
        aria-hidden="true"
      />
    </UButton>

    <template #content>
      <div class="flex h-12 items-center justify-between border-b border-default pr-2 pl-4">
        <h2 class="text-sm font-semibold text-highlighted">
          Notifications
        </h2>
        <UButton
          to="/alerts"
          color="neutral"
          variant="ghost"
          size="md"
          trailing-icon="i-lucide-arrow-right"
          label="View all"
          @click="open = false"
        />
      </div>

      <div class="max-h-[min(440px,70dvh)] overflow-y-auto overscroll-contain">
        <ErrorState
          v-if="error && !items"
          compact
          :message="error"
          :retrying="loading"
          @retry="load"
        />
        <AlertsRowSkeleton
          v-else-if="!items"
          compact
          :heading="false"
          :rows="4"
          class="p-1.5"
        />
        <EmptyState
          v-else-if="!latest.length"
          compact
          icon="i-lucide-bell"
          title="No notifications yet"
          description="Booking confirmations, reminders and changes show up here."
        />
        <ul
          v-else
          class="p-1.5"
          aria-label="Latest notifications"
        >
          <li
            v-for="item in latest"
            :key="item.id"
          >
            <AlertsNotificationRow
              :item="item"
              :unread="isUnread(item, openedSeenAt, now)"
              compact
              @click="open = false"
            />
          </li>
        </ul>
      </div>
    </template>
  </UPopover>
</template>
