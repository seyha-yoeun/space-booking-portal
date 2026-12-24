<script lang="ts">
import type { SessionResponse } from '#shared/types/api'
import { api } from '~/api'

/** "Chrome on Windows" and a device kind from a User-Agent string. */
export function describeAgent(ua: string | null): { label: string, icon: string } {
  if (!ua) return { label: 'Unknown device', icon: 'i-lucide-monitor' }
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /SamsungBrowser/.test(ua)
        ? 'Samsung Internet'
        : /Firefox\/|FxiOS/.test(ua)
          ? 'Firefox'
          : /Chrome\/|CriOS/.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua) ? 'Safari' : null
  const os = /iPad/.test(ua)
    ? 'iPad'
    : /iPhone/.test(ua)
      ? 'iPhone'
      : /Android/.test(ua)
        ? 'Android'
        : /CrOS/.test(ua)
          ? 'ChromeOS'
          : /Mac OS X|Macintosh/.test(ua)
            ? 'macOS'
            : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : null
  const icon = /iPhone|Android.*Mobile/.test(ua)
    ? 'i-lucide-smartphone'
    : /iPad|Android/.test(ua) ? 'i-lucide-tablet' : 'i-lucide-monitor'
  if (browser && os) return { label: `${browser} on ${os}`, icon }
  return { label: browser ?? os ?? 'Other app', icon }
}

/** "::ffff:203.0.113.4" (an IPv4 address seen over IPv6) reads as "203.0.113.4". */
export function displayIp(ip: string): string {
  return ip.replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '')
}
</script>

<script setup lang="ts">
/** GET /users/me/sessions: where the account is signed in; sign out one device or all of them. */
const props = withDefaults(defineProps<{ dense?: boolean }>(), { dense: false })

const session = useSession()
const confirm = useConfirm()
const now = useNow(60_000)
const { busy, run } = useAction()
const revoking = ref<string | null>(null)

const { data, error, pending, refresh } = useLoader(() => api.me.sessions())
const rows = computed(() => [...(data.value ?? [])]
  .sort((a, b) => Number(b.current) - Number(a.current) || b.lastActiveAt.localeCompare(a.lastActiveAt))
  .map(s => ({ ...s, agent: describeAgent(s.userAgent) })))
const size = computed(() => (props.dense ? 'sm' : 'md'))

async function signOut(s: SessionResponse & { agent: { label: string } }) {
  const ok = await confirm({
    title: `Sign out ${s.agent.label}?`,
    description: 'That device will need your password to sign in again.',
    confirmLabel: 'Sign out device',
    cancelLabel: 'Keep it',
    destructive: true,
  })
  if (!ok) return
  revoking.value = s.id
  const done = await run(() => api.me.revokeSession(s.id), { success: `Signed out ${s.agent.label}`, error: 'Couldn’t sign out that device' })
  revoking.value = null
  // 404: it was already gone; either way the list is re-read.
  if (done || !s.current) await refresh()
}

async function signOutEverywhere() {
  const ok = await confirm({
    title: 'Sign out everywhere?',
    description: 'Every device, this one included, will need your password to sign in again.',
    confirmLabel: 'Sign out everywhere',
    cancelLabel: 'Cancel',
    destructive: true,
  })
  if (ok) await session.logoutAll()
}
</script>

<template>
  <div>
    <LoadingRows
      v-if="pending && !data"
      :rows="2"
    />
    <ErrorState
      v-else-if="error && !data"
      title="Couldn’t load your devices"
      :message="error"
      compact
      :retrying="pending"
      @retry="refresh"
    />
    <template v-else-if="data">
      <ul class="divide-y divide-default border-y border-default">
        <li
          v-for="s in rows"
          :key="s.id"
          class="flex items-center gap-3.5"
          :class="dense ? 'min-h-12 py-2' : 'min-h-16 py-3'"
        >
          <UIcon
            :name="s.agent.icon"
            class="flex-none text-muted"
            :class="dense ? 'size-4' : 'size-5'"
          />
          <div class="min-w-0 flex-1">
            <p
              class="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-medium text-highlighted"
              :class="dense ? '' : 'text-[0.9375rem]'"
            >
              {{ s.agent.label }}
              <UBadge
                v-if="s.current"
                color="neutral"
                variant="soft"
                size="sm"
              >
                This device
              </UBadge>
            </p>
            <p class="mt-0.5 truncate text-[0.8125rem] text-muted">
              <span
                v-if="s.ip"
                class="font-mono text-xs"
              >{{ displayIp(s.ip) }}</span><span
                v-if="s.ip"
                aria-hidden="true"
              > · </span><time
                :datetime="s.lastActiveAt"
                :title="fmtStamp(s.lastActiveAt)"
              >Last active {{ fmtRelative(s.lastActiveAt, now) }}</time>
            </p>
          </div>
          <UButton
            v-if="!s.current"
            color="neutral"
            variant="ghost"
            :size="size"
            :loading="revoking === s.id"
            :disabled="busy && revoking !== s.id"
            @click="signOut(s)"
          >
            Sign out
          </UButton>
        </li>
      </ul>
      <div
        class="flex flex-wrap items-center justify-between gap-3"
        :class="dense ? 'mt-3' : 'mt-4'"
      >
        <p class="text-[0.8125rem] text-muted">
          {{ rows.length === 1 ? 'You’re only signed in here.' : `Signed in on ${rows.length} devices.` }}
        </p>
        <UButton
          color="error"
          variant="outline"
          :size="dense ? 'md' : 'lg'"
          icon="i-lucide-log-out"
          @click="signOutEverywhere"
        >
          Sign out everywhere
        </UButton>
      </div>
    </template>
  </div>
</template>
