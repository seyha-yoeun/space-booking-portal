<script setup lang="ts">
/**
 * Panel tab: the account's alert history with delivery errors
 * (GET /admin/users/:id/notifications, newest first). Alerts carry no place,
 * so times are viewer-local.
 */
import { api } from '~/api'

const props = defineProps<{ userId: string, version: number }>()

const LIMIT = 20
const page = ref(1)
watch(() => props.userId, () => (page.value = 1))

const { data, error, pending, refresh } = useLoader(
  () => api.admin.users.notifications(props.userId, { page: page.value, limit: LIMIT }),
  { watch: [() => props.userId, () => props.version, page] },
)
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
      icon="i-lucide-bell-off"
      title="No alerts yet"
      description="Booking confirmations, reminders and sign-in codes sent to this account show up here."
    />
    <template v-else-if="data">
      <ul class="border-t border-default">
        <li
          v-for="n in data.items"
          :key="n.id"
          class="flex items-start gap-3 border-b border-default px-5 py-3"
        >
          <UIcon
            :name="NOTIFICATION_TYPE[n.type].icon"
            class="mt-0.5 size-4 flex-none text-muted"
          />
          <div class="min-w-0 flex-1">
            <div class="flex items-baseline justify-between gap-3">
              <p class="truncate text-highlighted">
                {{ NOTIFICATION_TYPE[n.type].label }}
              </p>
              <span
                class="inline-flex flex-none items-center gap-1.5 text-xs"
                :class="n.status === 'FAILED' ? TONE.overdue.text : 'text-muted'"
              >
                <StatusMark
                  :tone="NOTIFICATION_STATUS[n.status].tone"
                  :mark="n.status === 'PENDING' ? 'ring' : 'dot'"
                  size="sm"
                />
                {{ NOTIFICATION_STATUS[n.status].label }}
              </span>
            </div>
            <p class="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
              <UIcon
                :name="NOTIFICATION_CHANNEL[n.channel].icon"
                class="size-3"
              />
              {{ NOTIFICATION_CHANNEL[n.channel].label }}
              <span aria-hidden="true">·</span>
              <time
                class="font-mono"
                :datetime="n.sentAt ?? n.scheduledAt"
              >{{ fmtStamp(n.sentAt ?? n.scheduledAt) }}</time>
              <template v-if="n.attempts > 1">
                <span aria-hidden="true">·</span>
                {{ n.attempts }} attempts
              </template>
            </p>
            <p
              v-if="n.lastError"
              class="mt-1.5 rounded-md bg-error/[0.07] px-2 py-1 font-mono text-[11.5px] leading-4 break-words whitespace-normal"
              :class="TONE.overdue.text"
            >
              {{ n.lastError }}
            </p>
          </div>
        </li>
      </ul>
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
