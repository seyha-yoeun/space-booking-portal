<script setup lang="ts">
import { api } from '~/api'

/**
 * The member's library (LMS) card link (USER only). GET my-link answers 404
 * when nothing is linked. Linking starts in the library's own system, which
 * sends the member to /link?code=…; here they can see and remove it.
 */
const props = withDefaults(defineProps<{ dense?: boolean }>(), { dense: false })

const confirm = useConfirm()
const { busy, run } = useAction()
const { data, error, status, pending, refresh } = useLoader(() => api.libraryLink.get(), { revalidateOnActivate: true })
const notLinked = computed(() => status.value === 404)
const size = computed(() => (props.dense ? 'md' : 'lg'))

const standing = computed(() => {
  const eligible = data.value?.eligible
  if (eligible === true) return { tone: 'active' as const, label: 'In good standing' }
  if (eligible === false) return { tone: 'overdue' as const, label: 'Not in good standing: library places may refuse bookings' }
  return { tone: 'ended' as const, label: 'Not reported by the library yet' }
})

async function unlink() {
  if (!data.value) return
  const ok = await confirm({
    title: `Unlink library member ${data.value.memberId}?`,
    description: 'Library places will no longer see your card standing. You can link it again from your library account.',
    confirmLabel: 'Unlink card',
    cancelLabel: 'Keep it',
    destructive: true,
  })
  if (!ok) return
  await run(() => api.libraryLink.unlink(), { success: 'Library card unlinked', error: 'Couldn’t unlink your library card' })
  // Also after a 404 (unlinked elsewhere): show what is true now.
  await refresh()
}
</script>

<template>
  <div class="max-w-[560px]">
    <LoadingRows
      v-if="pending && !data && !notLinked"
      :rows="1"
    />
    <div
      v-else-if="notLinked"
      class="flex items-start gap-3.5 border-y border-default"
      :class="dense ? 'py-3' : 'py-4'"
    >
      <UIcon
        name="i-lucide-library-big"
        class="mt-0.5 flex-none text-muted"
        :class="dense ? 'size-4' : 'size-5'"
      />
      <div>
        <p
          class="font-medium text-highlighted"
          :class="dense ? '' : 'text-[0.9375rem]'"
        >
          No library card linked
        </p>
        <p class="mt-0.5 text-[0.8125rem] leading-5 text-muted">
          Sign in to your library account and choose to connect Space Booking. It sends you a link that finishes here.
        </p>
      </div>
    </div>
    <ErrorState
      v-else-if="error && !data"
      title="Couldn’t load your library card"
      :message="error"
      compact
      :retrying="pending"
      @retry="refresh"
    />
    <template v-else-if="data">
      <PropertyList
        :label-width="dense ? '120px' : '136px'"
        :class="dense ? '' : 'text-body'"
      >
        <PropertyRow label="Member">
          <span class="font-mono text-highlighted">{{ data.memberId }}</span>
        </PropertyRow>
        <PropertyRow label="Standing">
          <StatusDot
            :tone="standing.tone"
            :label="standing.label"
          />
        </PropertyRow>
        <PropertyRow label="Linked">
          {{ fmtDay2(data.linkedAt) }}
        </PropertyRow>
      </PropertyList>
      <UButton
        color="error"
        variant="outline"
        :size="size"
        :loading="busy"
        :class="dense ? 'mt-3' : 'mt-4'"
        @click="unlink"
      >
        Unlink card
      </UButton>
    </template>
  </div>
</template>
