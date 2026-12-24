<script setup lang="ts">
/**
 * Panel tab: the account's signed-in devices (GET /admin/users/:id/sessions)
 * and "Sign out everywhere" (POST …/revoke-sessions). The API has no per-device
 * revoke for staff. Only rendered when the account policy allows managing it.
 */
import { api } from '~/api'

const props = defineProps<{ userId: string, name: string, version: number }>()
const emit = defineEmits<{ changed: [] }>()

const { data, error, pending, refresh } = useLoader(() => api.admin.users.sessions(props.userId), {
  watch: [() => props.userId, () => props.version],
})

const now = useNow(60_000)
const confirm = useConfirm()
const { busy, run } = useAction()

async function revokeAll() {
  const ok = await confirm({
    title: `Sign ${props.name} out everywhere?`,
    description: 'Every session on every device ends within a few minutes. They can sign in again; to stop that, suspend the account instead.',
    confirmLabel: 'Sign out everywhere',
    destructive: true,
  })
  if (!ok) return
  const done = await run(() => api.admin.users.revokeSessions(props.userId), { success: 'Signed out everywhere' })
  if (done) {
    await refresh()
    emit('changed')
  }
}

/** "Chrome on macOS" from a user-agent string; the raw string stays in the tooltip. */
function device(ua: string | null): string {
  if (!ua) return 'Unknown device'
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : null
  const os = /iPhone|iPad|iPod/.test(ua)
    ? 'iOS'
    : /Android/.test(ua)
      ? 'Android'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : null
  if (browser && os) return `${browser} on ${os}`
  return browser ?? os ?? ua.slice(0, 48)
}

function icon(ua: string | null): string {
  return ua && /iPhone|Android|Mobile/.test(ua) ? 'i-lucide-smartphone' : 'i-lucide-monitor'
}
</script>

<template>
  <div>
    <div class="flex items-center justify-between gap-3 px-5 py-3">
      <p class="text-muted">
        <template v-if="data">
          {{ data.length === 1 ? '1 active session' : `${data.length} active sessions` }}
        </template>
        <template v-else>
          Active sessions
        </template>
      </p>
      <UButton
        size="sm"
        color="neutral"
        variant="outline"
        icon="i-lucide-monitor-off"
        :loading="busy"
        :disabled="!data?.length"
        @click="revokeAll"
      >
        Sign out everywhere
      </UButton>
    </div>

    <LoadingRows
      v-if="pending && !data"
      variant="console"
      :rows="3"
    />
    <ErrorState
      v-else-if="error"
      compact
      :message="error"
      :retrying="pending"
      @retry="refresh"
    />
    <EmptyState
      v-else-if="data && !data.length"
      compact
      icon="i-lucide-monitor-off"
      title="Not signed in anywhere"
      description="There are no active sessions on any device."
    />
    <ul
      v-else-if="data"
      class="border-t border-default"
    >
      <li
        v-for="s in data"
        :key="s.id"
        class="flex items-start gap-3 border-b border-default px-5 py-3"
      >
        <UIcon
          :name="icon(s.userAgent)"
          class="mt-0.5 size-4 flex-none text-muted"
        />
        <div class="min-w-0 flex-1">
          <p
            class="truncate text-highlighted"
            :title="s.userAgent ?? undefined"
          >
            {{ device(s.userAgent) }}
          </p>
          <p class="mt-0.5 text-xs text-muted">
            <span
              v-if="s.ip"
              class="font-mono"
            >{{ s.ip }} · </span>
            Last active {{ fmtRelative(s.lastActiveAt, now) }} · expires {{ fmtDay2(s.expiresAt) }}
          </p>
        </div>
      </li>
    </ul>
  </div>
</template>
