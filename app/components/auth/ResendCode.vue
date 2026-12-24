<script lang="ts">
import { useSessionStorage } from '@vueuse/core'

/** The API sends at most one code a minute per account and purpose (OTP_RESEND_COOLDOWN_MS). */
export const RESEND_COOLDOWN_MS = 60_000

export type CodePurpose = 'verify' | 'reset' | 'email-change'

/**
 * When the last code for (purpose, email) was sent from this tab, so the
 * cooldown carries over from register → verify and forgot → reset, and
 * survives a reload.
 */
export function useCodeCooldown(purpose: CodePurpose, email: Ref<string>) {
  const sent = useSessionStorage<Record<string, number>>('sb-code-sent', {})
  const key = computed(() => `${purpose}:${email.value.trim().toLowerCase()}`)
  const availableAt = computed(() => (sent.value[key.value] ?? 0) + RESEND_COOLDOWN_MS)
  function markSent(address = email.value) {
    sent.value = { ...sent.value, [`${purpose}:${address.trim().toLowerCase()}`]: Date.now() }
  }
  return { availableAt, markSent }
}
</script>

<script setup lang="ts">
/**
 * "Didn’t get it? Send a new code", with the visible 60 s cooldown the API
 * enforces. The parent sends the code and calls `markSent` on success.
 */
const props = withDefaults(defineProps<{
  /** Epoch ms when a new code may be requested. */
  availableAt: number
  busy?: boolean
  dense?: boolean
}>(), { busy: false, dense: false })

defineEmits<{ resend: [] }>()

const now = useNow(1000)
const wait = computed(() => Math.max(0, Math.ceil((props.availableAt - now.value.getTime()) / 1000)))
const countdown = computed(() => `${Math.floor(wait.value / 60)}:${String(wait.value % 60).padStart(2, '0')}`)
</script>

<template>
  <p
    class="flex flex-wrap items-center gap-x-1.5 text-toned"
    :class="dense ? 'text-[0.8125rem]' : 'text-sm'"
  >
    <span>Didn’t get it?</span>
    <span
      v-if="wait > 0"
      class="text-muted"
    >You can send a new code in <span class="num font-medium text-default">{{ countdown }}</span></span>
    <UButton
      v-else
      variant="link"
      color="neutral"
      :size="dense ? 'sm' : 'md'"
      class="h-auto p-0 font-medium text-highlighted underline-offset-4 hover:underline"
      :loading="busy"
      @click="$emit('resend')"
    >
      Send a new code
    </UButton>
  </p>
</template>
