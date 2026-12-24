<script setup lang="ts">
/**
 * Approve / Reject for a pending admin request (SUPER_ADMIN), each confirmed
 * first. Approving makes the account an ADMIN; rejecting keeps it a member.
 * Emits `decided` once the API has answered, so the caller can reload.
 */
import { api } from '~/api'

const props = withDefaults(defineProps<{
  userId: string
  name: string
  size?: 'sm' | 'md'
}>(), { size: 'sm' })

const emit = defineEmits<{ decided: [decision: 'approve' | 'reject'] }>()

const confirm = useConfirm()
const { busy, run } = useAction()

async function decide(decision: 'approve' | 'reject') {
  const approve = decision === 'approve'
  const ok = await confirm(approve
    ? {
        title: `Give ${props.name} staff access?`,
        description: 'Their account becomes an admin account. They can sign in to the console and manage members, bookings and places.',
        confirmLabel: 'Approve',
      }
    : {
        title: `Reject ${props.name}’s request?`,
        description: 'Their account stays a member account and they can sign in to the member app.',
        confirmLabel: 'Reject request',
        destructive: true,
      })
  if (!ok) return
  await run(() => api.auth.decideAdminRequest(props.userId, decision), {
    success: approve ? `${props.name} is now an admin` : 'Request rejected',
    error: approve ? 'Couldn’t approve the request' : 'Couldn’t reject the request',
  })
  // A 404 means someone else already decided: reload either way.
  emit('decided', decision)
}
</script>

<template>
  <span class="inline-flex items-center gap-1.5">
    <UButton
      :size="size"
      icon="i-lucide-check"
      :disabled="busy"
      @click.stop="decide('approve')"
    >
      Approve
    </UButton>
    <UButton
      :size="size"
      color="neutral"
      variant="outline"
      :disabled="busy"
      @click.stop="decide('reject')"
    >
      Reject
    </UButton>
  </span>
</template>
