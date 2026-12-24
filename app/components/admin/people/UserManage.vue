<script setup lang="ts">
/**
 * The account actions the signed-in staff member may take on `user`, each with
 * its consequence in one line. Follows the API's account policy: actions that
 * are never allowed are not shown (with one sentence saying why); actions that
 * are blocked for now are shown disabled with the reason.
 *
 * Endpoints: POST /admin/users/:id/{suspend,reactivate,verify-email,restore,revoke-sessions},
 * DELETE /admin/users/:id, PATCH /admin/users/:id (resetNoShowCount), PATCH /admin/users/:id/role.
 */
import type { UserDetailResponse } from '#shared/types/api'
import { api } from '~/api'
import { canManageAccount, cannotManageReason } from './AccountState.vue'

const props = defineProps<{ user: UserDetailResponse }>()
const emit = defineEmits<{ changed: [] }>()

const session = useSession()
const confirm = useConfirm()
const { busy, run } = useAction()

const actor = computed(() => session.user.value)
const manageable = computed(() => canManageAccount(actor.value, props.user))
const closed = computed(() => !!props.user.deletedAt)
const first = computed(() => props.user.name.split(/\s+/)[0] || props.user.name)
const seatInUse = computed(() => props.user.bookings.active > 0)
const upcoming = computed(() => props.user.bookings.upcoming)

interface Action {
  key: string
  label: string
  /** What happens, in one line. */
  detail: string
  button: string
  icon: string
  danger?: boolean
  /** Why it can't be done right now (shown instead of `detail`, button disabled). */
  blocked?: string | null
  onClick: () => void
}

async function act(opts: { title: string, description: string, confirmLabel: string, destructive?: boolean }, call: () => Promise<unknown>, success: string) {
  if (!(await confirm(opts))) return
  const done = await run(call, { success })
  // Reload either way: a 409 / 403 usually means the account changed meanwhile.
  emit('changed')
  return done
}

const actions = computed<Action[]>(() => {
  const u = props.user
  const id = u.id
  if (closed.value) {
    return [
      {
        key: 'restore',
        label: 'Restore account',
        detail: 'Reopens the account so they can sign in again. Cancelled bookings stay cancelled.',
        button: 'Restore',
        icon: 'i-lucide-archive-restore',
        onClick: () => act({
          title: `Restore ${u.name}’s account?`,
          description: 'They can sign in again. Bookings cancelled when it was closed stay cancelled.',
          confirmLabel: 'Restore account',
        }, () => api.admin.users.restore(id), 'Account restored'),
      },
      revokeAction(),
    ]
  }

  const list: Action[] = []
  if (!u.emailVerifiedAt) {
    list.push({
      key: 'verify',
      label: 'Verify email',
      detail: `Confirms ${u.email} for them, so they can sign in without the emailed code.`,
      button: 'Verify',
      icon: 'i-lucide-mail-check',
      onClick: () => act({
        title: `Verify ${u.email}?`,
        description: 'Only do this when you’re sure the address belongs to them.',
        confirmLabel: 'Verify email',
      }, () => api.admin.users.verifyEmail(id), 'Email verified'),
    })
  }
  if (u.noShowCount > 0) {
    list.push({
      key: 'noshows',
      label: 'Reset no-shows',
      detail: `Sets the no-show count (${u.noShowCount}) back to 0. Past bookings keep their status.`,
      button: 'Reset',
      icon: 'i-lucide-rotate-ccw',
      onClick: () => act({
        title: `Reset ${first.value}’s no-shows to 0?`,
        description: `The count goes from ${u.noShowCount} to 0. Their booking history doesn’t change.`,
        confirmLabel: 'Reset no-shows',
      }, () => api.admin.users.update(id, { resetNoShowCount: true }), 'No-shows reset'),
    })
  }
  if (session.isSuperAdmin.value && (u.role === 'USER' || u.role === 'ADMIN')) {
    const toAdmin = u.role === 'USER'
    list.push({
      key: 'role',
      label: toAdmin ? 'Make admin' : 'Make member',
      detail: toAdmin
        ? 'Gives console access. They are signed out everywhere and get it at their next sign-in.'
        : 'Removes console access. They are signed out everywhere.',
      blocked: u.adminRequestStatus === 'PENDING'
        ? 'They have a pending admin request: approve or reject it instead.'
        : null,
      button: toAdmin ? 'Make admin' : 'Make member',
      icon: toAdmin ? 'i-lucide-shield-plus' : 'i-lucide-shield-minus',
      onClick: () => act({
        title: toAdmin ? `Make ${u.name} an admin?` : `Make ${u.name} a member?`,
        description: toAdmin
          ? 'They can manage members, bookings and places. They are signed out on every device now and get console access when they sign in again.'
          : 'They lose console access and are signed out on every device now.',
        confirmLabel: toAdmin ? 'Make admin' : 'Make member',
        destructive: !toAdmin,
      }, () => api.admin.users.changeRole(id, toAdmin ? 'ADMIN' : 'USER'), toAdmin ? `${u.name} is now an admin` : `${u.name} is now a member`),
    })
  }
  list.push(revokeAction())
  if (u.isActive) {
    list.push({
      key: 'suspend',
      label: 'Suspend',
      detail: 'Blocks sign-in and ends every session. Their bookings stay as they are.',
      button: 'Suspend',
      icon: 'i-lucide-user-x',
      danger: true,
      onClick: () => act({
        title: `Suspend ${u.name}?`,
        description: 'They are signed out everywhere and can’t sign in until you reactivate the account. Their bookings are not cancelled.',
        confirmLabel: 'Suspend account',
        destructive: true,
      }, () => api.admin.users.suspend(id), 'Account suspended'),
    })
  }
  else {
    list.push({
      key: 'reactivate',
      label: 'Reactivate',
      detail: 'Lets them sign in again.',
      button: 'Reactivate',
      icon: 'i-lucide-user-check',
      onClick: () => act({
        title: `Reactivate ${u.name}?`,
        description: 'They can sign in again straight away.',
        confirmLabel: 'Reactivate',
      }, () => api.admin.users.reactivate(id), 'Account reactivated'),
    })
  }
  list.push({
    key: 'close',
    label: 'Close account',
    detail: upcoming.value
      ? `Cancels ${upcoming.value === 1 ? 'their upcoming booking' : `their ${upcoming.value} upcoming bookings`} and signs them out. You can restore it later.`
      : 'Signs them out and blocks sign-in. You can restore it later.',
    blocked: seatInUse.value ? `${first.value} is in a seat right now: check them out before closing the account.` : null,
    button: 'Close',
    icon: 'i-lucide-archive',
    danger: true,
    onClick: () => act({
      title: `Close ${u.name}’s account?`,
      description: upcoming.value
        ? `Their ${upcoming.value === 1 ? 'upcoming booking is' : `${upcoming.value} upcoming bookings are`} cancelled and they are signed out everywhere. You can restore the account later; cancelled bookings stay cancelled.`
        : 'They are signed out everywhere and can’t sign in. You can restore the account later.',
      confirmLabel: 'Close account',
      destructive: true,
    }, () => api.admin.users.close(id), 'Account closed'),
  })
  return list
})

function revokeAction(): Action {
  const u = props.user
  return {
    key: 'revoke',
    label: 'Sign out everywhere',
    detail: 'Ends every session on every device. They can sign in again.',
    button: 'Sign out',
    icon: 'i-lucide-monitor-off',
    onClick: () => act({
      title: `Sign ${u.name} out everywhere?`,
      description: 'Every session ends within a few minutes. They can sign in again; to stop that, suspend the account.',
      confirmLabel: 'Sign out everywhere',
      destructive: true,
    }, () => api.admin.users.revokeSessions(u.id), 'Signed out everywhere'),
  }
}
</script>

<template>
  <section aria-labelledby="manage-heading">
    <h3
      id="manage-heading"
      class="mb-1 font-semibold text-highlighted"
    >
      Manage
    </h3>

    <p
      v-if="!manageable"
      class="flex gap-2 py-2 text-toned"
    >
      <UIcon
        name="i-lucide-lock"
        class="mt-0.5 size-3.5 flex-none text-muted"
      />
      <span>
        {{ cannotManageReason(actor, user) }}
        <NuxtLink
          v-if="actor?.id === user.id"
          to="/admin/account"
          class="text-highlighted underline underline-offset-2"
        >Open Account settings</NuxtLink>
      </span>
    </p>

    <template v-else>
      <p
        v-if="closed"
        class="py-1 text-xs text-muted"
      >
        Restore the account to edit it, suspend it or change its role.
      </p>
      <ul>
        <li
          v-for="a in actions"
          :key="a.key"
          class="flex items-center gap-3 border-b border-default py-2.5 last:border-b-0"
        >
          <div class="min-w-0 flex-1">
            <p
              class="font-medium"
              :class="a.danger ? TONE.overdue.text : 'text-highlighted'"
            >
              {{ a.label }}
            </p>
            <p
              class="mt-0.5 text-xs leading-[18px]"
              :class="a.blocked ? TONE.missed.text : 'text-muted'"
            >
              {{ a.blocked ?? a.detail }}
            </p>
          </div>
          <UButton
            size="sm"
            :color="a.danger ? 'error' : 'neutral'"
            variant="outline"
            :icon="a.icon"
            :disabled="busy || !!a.blocked"
            :aria-label="`${a.label}: ${user.name}`"
            @click="a.onClick"
          >
            {{ a.button }}
          </UButton>
        </li>
      </ul>
    </template>
  </section>
</template>
