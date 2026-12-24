<script setup lang="ts">
/**
 * The one-time QR in its framed box (board 4: 214 px frame, 188 px code),
 * with the caption, "New code", and for a multi-seat booking the choice of
 * one code for all seats or one per seat. Codes are issued by the page:
 * every issue revokes the previous code, so this component never fetches.
 */
import type { QrCode, QrMode, QrPurpose } from '#shared/types/api'

const props = defineProps<{
  purpose: QrPurpose
  codes: QrCode[] | null
  loading: boolean
  error: string | null
  timezone: string
  /** End of the check-in window: a code that expires sooner says so. */
  closesAt?: number
  /** Several seats on this pass: offer one code per seat. */
  multi: boolean
}>()

const mode = defineModel<QrMode>('mode', { default: 'GROUP' })
const emit = defineEmits<{ renew: [] }>()

const each = computed({
  get: () => mode.value === 'EACH',
  set: (value: boolean) => (mode.value = value ? 'EACH' : 'GROUP'),
})
const several = computed(() => (props.codes?.length ?? 0) > 1)
const caption = computed(() => props.purpose === 'CHECK_IN'
  ? 'Show this at the front desk scanner. It works once; getting a new code cancels this one.'
  : 'Show this at the front desk when you leave. It works once; getting a new code cancels this one.')
const verb = computed(() => (props.purpose === 'CHECK_IN' ? 'Check-in' : 'Check-out'))

function expiresEarly(code: QrCode) {
  return props.purpose === 'CHECK_IN' && props.closesAt !== undefined && Date.parse(code.expiresAt) < props.closesAt
}
</script>

<template>
  <div class="flex flex-col items-center">
    <div
      v-if="loading && !codes"
      class="mt-4 size-[214px] rounded-lg border border-accented p-3"
      aria-busy="true"
    >
      <USkeleton class="size-full rounded-sm" />
      <span class="sr-only">Getting your code…</span>
    </div>

    <div
      v-else-if="error"
      class="mt-4 flex size-[214px] flex-col items-center justify-center gap-3 rounded-lg border border-accented p-4 text-center"
      role="alert"
    >
      <UIcon
        name="i-lucide-qr-code"
        class="size-6 text-muted"
      />
      <p class="text-[0.8125rem] leading-[19px] text-toned">
        {{ error }}
      </p>
      <UButton
        color="neutral"
        variant="outline"
        icon="i-lucide-rotate-ccw"
        :loading="loading"
        @click="emit('renew')"
      >
        Try again
      </UButton>
    </div>

    <ul
      v-else-if="codes"
      class="mt-4 grid justify-center gap-3"
      :class="several ? 'grid-cols-2' : 'grid-cols-1'"
      :aria-busy="loading"
    >
      <li
        v-for="code in codes"
        :key="code.payload"
        class="flex flex-col items-center"
      >
        <p
          v-if="several"
          class="mb-1.5 font-mono text-sm font-medium text-highlighted"
        >
          {{ code.seatLabels.join(', ') }}
        </p>
        <div
          class="rounded-lg border border-accented bg-white transition-opacity duration-150"
          :class="[several ? 'size-[164px] p-2.5 md:size-[214px] md:p-3' : 'size-[214px] p-3', loading ? 'opacity-40' : '']"
        >
          <img
            :src="code.imageDataUrl"
            :alt="`${verb} code for ${code.seatLabels.join(', ')}`"
            class="size-full [image-rendering:pixelated]"
          >
        </div>
        <p
          v-if="expiresEarly(code)"
          class="mt-1.5 text-xs text-muted"
        >
          Expires at <span class="font-mono">{{ fmtTime(code.expiresAt, timezone) }}</span>
        </p>
      </li>
    </ul>

    <p class="mt-3 max-w-[290px] text-center text-[0.8125rem] leading-[19px] text-balance text-toned">
      {{ caption }}
    </p>

    <div class="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
      <UButton
        color="neutral"
        variant="ghost"
        icon="i-lucide-refresh-cw"
        :loading="loading && !!codes"
        :disabled="loading"
        @click="emit('renew')"
      >
        New code
      </UButton>
      <USwitch
        v-if="multi"
        v-model="each"
        :disabled="loading"
        label="One code per seat"
        :ui="{ label: 'text-sm font-normal text-toned' }"
      />
    </div>
  </div>
</template>
