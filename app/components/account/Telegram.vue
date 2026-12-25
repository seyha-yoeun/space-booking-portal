<script setup lang="ts">
import type { TelegramLinkResponse } from '#shared/types/api'
import { api } from '~/api'

/**
 * Booking alerts on Telegram (USER only). Connecting asks for a one-time
 * t.me link (POST /telegram/link), opens it in a new tab, and polls
 * GET /telegram/status for a minute while the member presses Start.
 */
const props = withDefaults(defineProps<{ dense?: boolean }>(), { dense: false })

const POLL_MS = 3000
const POLL_FOR_MS = 60_000

const confirm = useConfirm()
const toast = useToast()
const linking = useAction()
const unlinking = useAction()
const { data: status, error, pending, refresh } = useLoader(() => api.telegram.status(), { revalidateOnActivate: true })

const link = ref<TelegramLinkResponse | null>(null)
const polling = ref(false)
let timer: ReturnType<typeof setInterval> | null = null
let pollUntil = 0
const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone
const size = computed(() => (props.dense ? 'md' : 'lg'))

function stopPolling() {
  if (timer) clearInterval(timer)
  timer = null
  polling.value = false
}

async function poll() {
  if (Date.now() > pollUntil) return stopPolling()
  const s = await api.telegram.status().catch(() => null)
  if (!s?.linked) return
  status.value = s
  link.value = null
  stopPolling()
  toast.add({ title: s.username ? `Telegram connected as @${s.username}` : 'Telegram connected', color: 'success', icon: 'i-lucide-circle-check' })
}

function startPolling() {
  stopPolling()
  pollUntil = Date.now() + POLL_FOR_MS
  polling.value = true
  timer = setInterval(() => void poll(), POLL_MS)
}

async function connect() {
  // Opened inside the click so pop-up blockers allow it; pointed at t.me once the link exists.
  const tab = window.open('', '_blank')
  const res = await linking.run(() => api.telegram.link(), { error: 'Couldn’t start connecting Telegram' })
  if (!res) {
    tab?.close()
    if (status.value && !status.value.linked) await refresh()
    return
  }
  link.value = res
  if (tab) {
    tab.opener = null
    tab.location.href = res.url
  }
  startPolling()
}

function cancel() {
  stopPolling()
  link.value = null
}

async function disconnect() {
  const ok = await confirm({
    title: 'Stop Telegram alerts?',
    description: 'You won’t get reminders before your bookings start or end. You can connect again at any time.',
    confirmLabel: 'Disconnect',
    cancelLabel: 'Keep alerts',
    destructive: true,
  })
  if (!ok) return
  const done = await unlinking.run(() => api.telegram.unlink(), { success: 'Telegram disconnected', error: 'Couldn’t disconnect Telegram' })
  if (done) await refresh()
}

onBeforeUnmount(stopPolling)
</script>

<template>
  <div>
    <div
      v-if="pending && !status"
      class="flex items-center gap-3.5 border-y border-default py-4"
      aria-busy="true"
    >
      <span class="sr-only">Loading…</span>
      <USkeleton class="size-5 rounded-full" />
      <div class="flex flex-col gap-2">
        <USkeleton class="h-4 w-48" />
        <USkeleton class="h-3 w-32" />
      </div>
    </div>
    <ErrorState
      v-else-if="error && !status"
      title="Couldn’t load your alert settings"
      :message="error"
      compact
      :retrying="pending"
      @retry="refresh"
    />

    <template v-else-if="status?.linked">
      <div
        class="flex flex-wrap items-center gap-x-3.5 gap-y-3 border-y border-default"
        :class="dense ? 'py-3' : 'py-4'"
      >
        <UIcon
          name="i-lucide-send"
          class="flex-none text-muted"
          :class="dense ? 'size-4' : 'size-5'"
        />
        <div class="min-w-0 flex-1">
          <p
            class="font-medium text-highlighted"
            :class="dense ? '' : 'text-[0.9375rem]'"
          >
            Connected{{ status.username ? ` as @${status.username}` : '' }}
          </p>
          <p
            v-if="status.linkedAt"
            class="mt-0.5 text-[0.8125rem] text-muted"
          >
            Since {{ fmtDay2(status.linkedAt) }} · reminders before check-in, at the end and when you forget to check out
          </p>
        </div>
        <UButton
          color="neutral"
          variant="outline"
          :size="size"
          :loading="unlinking.busy.value"
          @click="disconnect"
        >
          Disconnect
        </UButton>
      </div>
    </template>

    <div
      v-else-if="link"
      class="border-y border-default"
      :class="dense ? 'py-3' : 'py-4'"
      aria-live="polite"
    >
      <p
        class="flex items-center gap-2.5 font-medium text-highlighted"
        :class="dense ? '' : 'text-[0.9375rem]'"
      >
        <UIcon
          :name="polling ? 'i-lucide-loader-circle' : 'i-lucide-send'"
          class="size-4 flex-none text-muted"
          :class="polling ? 'animate-spin' : ''"
        />
        {{ polling ? 'Waiting for Telegram…' : 'Not connected yet' }}
      </p>
      <p class="mt-1 text-[0.8125rem] leading-5 text-toned">
        {{ polling
          ? 'In Telegram, open the chat with our bot and press Start.'
          : 'If you pressed Start in Telegram, check again. Otherwise open the link once more.' }}
        The link works until <span class="font-mono">{{ fmtTime(link.expiresAt, viewerTz) }}</span>.
      </p>
      <div class="mt-3 flex flex-wrap gap-2">
        <UButton
          :to="link.url"
          target="_blank"
          rel="noopener noreferrer"
          color="neutral"
          variant="outline"
          :size="size"
          trailing-icon="i-lucide-arrow-up-right"
        >
          Open Telegram
        </UButton>
        <UButton
          v-if="!polling"
          color="neutral"
          variant="outline"
          :size="size"
          icon="i-lucide-rotate-ccw"
          @click="startPolling"
        >
          Check again
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          :size="size"
          @click="cancel"
        >
          Cancel
        </UButton>
      </div>
    </div>

    <div
      v-else-if="status"
      class="flex flex-wrap items-center gap-x-3.5 gap-y-3 border-y border-default"
      :class="dense ? 'py-3' : 'py-4'"
    >
      <UIcon
        name="i-lucide-bell-off"
        class="flex-none text-muted"
        :class="dense ? 'size-4' : 'size-5'"
      />
      <div class="min-w-0 flex-1">
        <p
          class="font-medium text-highlighted"
          :class="dense ? '' : 'text-[0.9375rem]'"
        >
          Not connected
        </p>
        <p class="mt-0.5 text-[0.8125rem] text-muted">
          Without it you won’t get reminders before a booking starts or ends.
        </p>
      </div>
      <UButton
        :size="size"
        icon="i-lucide-send"
        :loading="linking.busy.value"
        @click="connect"
      >
        Connect Telegram
      </UButton>
    </div>
  </div>
</template>
