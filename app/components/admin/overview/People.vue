<script setup lang="ts">
/** People at a glance (GET /admin/users/stats): accounts, recent sign-ups, problems, top no-shows. */
import type { UserStatsResponse } from '#shared/types/api'
import { NuxtLink } from '#components'

const props = defineProps<{
  stats: UserStatsResponse | null
  pending: boolean
  error: string | null
  isSuperAdmin: boolean
}>()
defineEmits<{ retry: [] }>()

const members = computed(() => props.stats?.byRole.find(r => r.role === 'USER')?.count ?? 0)
const staff = computed(() => (props.stats?.byRole ?? []).filter(r => r.role !== 'USER').reduce((s, r) => s + r.count, 0))

const rows = computed(() => {
  const s = props.stats
  if (!s) return []
  return [
    { label: 'Members', value: members.value, to: '/admin/users?view=members', hint: `${staff.value} staff` },
    { label: 'New in 7 days', value: s.newLast7Days, to: '/admin/users', hint: `${s.newLast30Days} in 30 days` },
    { label: 'Suspended', value: s.suspended, to: '/admin/users?view=suspended' },
    { label: 'Unverified email', value: s.unverified, to: '/admin/users?view=unverified' },
    {
      label: 'Admin requests',
      value: s.pendingAdminRequests,
      to: props.isSuperAdmin ? '/admin/users?view=requests' : undefined,
      hint: props.isSuperAdmin ? undefined : 'Super admins decide',
      warn: s.pendingAdminRequests > 0,
    },
  ]
})
</script>

<template>
  <section aria-labelledby="people-heading">
    <AdminOverviewSectionBar
      id="people-heading"
      title="People"
      :link="{ to: '/admin/users', label: 'Users' }"
    />
    <div
      v-if="pending && !stats"
      class="grid gap-3 px-4 py-3"
      aria-busy="true"
    >
      <USkeleton
        v-for="i in 5"
        :key="i"
        class="h-4"
      />
    </div>
    <ErrorState
      v-else-if="error && !stats"
      compact
      :message="error"
      :retrying="pending"
      @retry="$emit('retry')"
    />
    <template v-else-if="stats">
      <ul class="py-1.5">
        <li
          v-for="r in rows"
          :key="r.label"
        >
          <component
            :is="r.to ? NuxtLink : 'div'"
            :to="r.to"
            class="flex h-8 items-center gap-3 px-4 outline-none"
            :class="r.to ? 'transition-colors hover:bg-elevated focus-visible:bg-elevated' : ''"
          >
            <span class="text-toned">{{ r.label }}</span>
            <span
              v-if="r.hint"
              class="truncate text-xs text-muted"
            >{{ r.hint }}</span>
            <span
              class="num ml-auto font-medium"
              :class="r.warn ? 'text-warning' : 'text-highlighted'"
            >{{ r.value.toLocaleString('en-GB') }}</span>
          </component>
        </li>
      </ul>
      <div class="border-t border-default px-4 pt-3 pb-2">
        <h3 class="text-xs text-muted">
          Most no-shows
        </h3>
        <p
          v-if="!stats.topNoShows.length"
          class="py-2 text-muted"
        >
          No one has missed a booking.
        </p>
        <ol
          v-else
          class="mt-1.5"
        >
          <li
            v-for="u in stats.topNoShows"
            :key="u.id"
          >
            <NuxtLink
              :to="`/admin/users?id=${u.id}`"
              class="-mx-2 flex h-8 items-center gap-2.5 rounded-md px-2 outline-none hover:bg-elevated focus-visible:bg-elevated"
            >
              <UserAvatar
                :name="u.name"
                size="xs"
              />
              <span class="truncate text-highlighted">{{ u.name }}</span>
              <span class="num ml-auto text-warning">{{ u.noShowCount }}</span>
            </NuxtLink>
          </li>
        </ol>
      </div>
    </template>
  </section>
</template>
