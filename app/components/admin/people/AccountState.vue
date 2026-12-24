<script lang="ts">
import type { UserResponse, UserRole } from '#shared/types/api'

export type AccountStateKey = 'active' | 'suspended' | 'unverified' | 'requested' | 'closed'

/** Staff words for an account's state, with the tone and mark rows use. */
export const ACCOUNT_STATE: Record<AccountStateKey, { label: string, tone: StateTone, mark: StateMark, hint: string }> = {
  active: { label: 'Active', tone: 'ended', mark: 'dot', hint: 'Can sign in.' },
  suspended: { label: 'Suspended', tone: 'overdue', mark: 'dot', hint: 'Sign-in is refused and their sessions were ended.' },
  unverified: { label: 'Unverified', tone: 'missed', mark: 'ring', hint: 'The email address isn’t confirmed, so they can’t sign in yet.' },
  requested: { label: 'Request pending', tone: 'missed', mark: 'ring', hint: 'Asked for staff access; they can’t sign in until a super admin decides.' },
  closed: { label: 'Closed', tone: 'ended', mark: 'ban', hint: 'The account is closed; sign-in is refused.' },
}

/** The one state that matters most: closed, then suspended, unverified, request pending. */
export function accountState(u: Pick<UserResponse, 'deletedAt' | 'isActive' | 'emailVerifiedAt' | 'adminRequestStatus'>): AccountStateKey {
  if (u.deletedAt) return 'closed'
  if (!u.isActive) return 'suspended'
  if (!u.emailVerifiedAt) return 'unverified'
  if (u.adminRequestStatus === 'PENDING') return 'requested'
  return 'active'
}

interface Party { id: string, role: UserRole }

/**
 * Mirrors the API's account policy (src/users/policies/account-policy.ts):
 * an ADMIN manages USERs; a SUPER_ADMIN manages USERs and ADMINs; nobody
 * manages a SUPER_ADMIN or themselves. The API still decides every call.
 */
export function canManageAccount(actor: Party | null | undefined, target: Party): boolean {
  if (!actor || actor.id === target.id) return false
  if (target.role === 'SUPER_ADMIN') return false
  return actor.role === 'SUPER_ADMIN' || (actor.role === 'ADMIN' && target.role === 'USER')
}

/** Why the signed-in staff member cannot manage `target`, in their words. */
export function cannotManageReason(actor: Party | null | undefined, target: Party): string {
  if (actor?.id === target.id) return 'This is your account, so it can’t be changed from the Users list.'
  if (target.role === 'SUPER_ADMIN') return 'Super admin accounts can’t be changed from the console.'
  return 'Only a super admin can change admin accounts.'
}
</script>

<script setup lang="ts">
/** "● Active", "○ Unverified", "⃠ Closed": an account's state as a mark and a word. */
const props = withDefaults(defineProps<{
  user: Pick<UserResponse, 'deletedAt' | 'isActive' | 'emailVerifiedAt' | 'adminRequestStatus'>
  size?: 'sm' | 'md'
}>(), { size: 'md' })

const meta = computed(() => ACCOUNT_STATE[accountState(props.user)])
const textClass = computed(() => {
  const key = accountState(props.user)
  if (key === 'active') return 'text-toned'
  if (key === 'closed') return 'text-muted'
  return TONE[meta.value.tone].text
})
</script>

<template>
  <span class="inline-flex min-w-0 items-center gap-2">
    <StatusMark
      :tone="meta.tone"
      :mark="meta.mark"
      :size="size"
    />
    <span
      class="truncate"
      :class="textClass"
    >{{ meta.label }}</span>
  </span>
</template>
