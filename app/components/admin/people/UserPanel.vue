<script lang="ts">
import type { TabsItem } from '@nuxt/ui'
import { api } from '~/api'
import { ACCOUNT_STATE, accountState, canManageAccount } from './AccountState.vue'

export type UserPanelTab = 'overview' | 'sessions' | 'alerts' | 'activity'
</script>

<script setup lang="ts">
/**
 * The account panel beside the Users list (`?id=`): identity, role, state,
 * sign-in methods, linked accounts and booking stats from GET /admin/users/:id,
 * with tabs for sessions, alerts and activity, and the actions the account
 * policy allows. `version` changes when the page changed something, so the
 * panel reloads too.
 */
const props = defineProps<{
  userId: string | null
  version: number
  /** Name from the list row, for the breadcrumb while the account loads. */
  fallbackName?: string
}>()
const emit = defineEmits<{ close: [], changed: [] }>()
const tab = defineModel<UserPanelTab>('tab', { default: 'overview' })

const session = useSession()
const own = ref(0)
const { data, error, status, pending, refresh } = useLoader(
  () => (props.userId ? api.admin.users.get(props.userId) : Promise.resolve(null)),
  { watch: [() => props.userId, () => props.version, own] },
)
// Never show the previous account while the next one loads.
watch(() => props.userId, () => (data.value = null))
const user = computed(() => (data.value && data.value.id === props.userId ? data.value : null))

const manageable = computed(() => !!user.value && canManageAccount(session.user.value, user.value))
const state = computed(() => (user.value ? accountState(user.value) : null))

const tabs = computed<TabsItem[]>(() => [
  { value: 'overview', label: 'Overview' },
  ...(manageable.value ? [{ value: 'sessions', label: 'Sessions' }] : []),
  { value: 'alerts', label: 'Alerts' },
  { value: 'activity', label: 'Activity' },
])
// Sessions need the account policy; fall back when it doesn't apply.
watch([tab, manageable, user], () => {
  if (user.value && tab.value === 'sessions' && !manageable.value) tab.value = 'overview'
})

const editing = ref(false)
/** Booking is for members; staff accounts only show it if they have history from before a role change. */
const books = computed(() => !!user.value && (user.value.role === 'USER' || user.value.bookings.total > 0))

function changed() {
  own.value++
  emit('changed')
}

const signIn = computed(() => {
  if (!user.value) return ''
  const methods = [user.value.hasPassword ? 'Password' : null, user.value.googleLinked ? 'Google' : null].filter(Boolean)
  return methods.length ? methods.join(' · ') : 'No sign-in method'
})

const stats = computed(() => {
  const b = user.value?.bookings
  if (!b) return []
  return [
    { label: 'Upcoming', value: b.upcoming },
    { label: 'In a seat', value: b.active },
    { label: 'Completed', value: b.completed },
    { label: 'No-shows', value: b.expired },
    { label: 'Cancelled', value: b.cancelled },
    { label: 'Hours', value: Math.round(b.hoursBooked * 10) / 10 },
  ]
})

function eligibility(e: boolean | null): string {
  if (e === null) return 'eligibility unknown'
  return e ? 'eligible' : 'not eligible'
}
</script>

<template>
  <ConsolePanel
    :open="!!userId"
    :link="userId ? `/admin/users?id=${userId}` : undefined"
    title="Account"
    @close="emit('close')"
  >
    <template #crumb>
      <span>Users</span>
      <span aria-hidden="true">/</span>
      <span class="truncate text-toned">{{ user?.name ?? fallbackName ?? 'Account' }}</span>
    </template>

    <div
      v-if="pending && !user"
      class="px-5 pt-5"
      aria-busy="true"
    >
      <span class="sr-only">Loading account…</span>
      <div class="flex items-center gap-3">
        <USkeleton class="size-10 rounded-full" />
        <div class="flex flex-col gap-2">
          <USkeleton class="h-5 w-40" />
          <USkeleton class="h-3 w-52" />
        </div>
      </div>
      <div class="mt-6 flex flex-col gap-3">
        <div
          v-for="i in 7"
          :key="i"
          class="flex gap-3"
        >
          <USkeleton class="h-3 w-20" />
          <USkeleton class="h-3 w-40" />
        </div>
      </div>
    </div>

    <EmptyState
      v-else-if="status === 404"
      compact
      icon="i-lucide-user-round-x"
      title="Account not found"
      description="It may have been removed, or the link is wrong."
    />
    <ErrorState
      v-else-if="error"
      compact
      :message="error"
      :retrying="pending"
      @retry="refresh"
    />

    <div
      v-else-if="user && state"
      class="pb-8"
    >
      <div class="px-5 pt-5">
        <div class="flex items-center gap-3">
          <UserAvatar
            :name="user.name"
            :src="user.avatarUrl"
            size="lg"
          />
          <div class="min-w-0">
            <h2 class="truncate text-[20px] leading-7 font-semibold tracking-[-0.01em] text-highlighted">
              {{ user.name }}
            </h2>
            <p class="truncate text-toned">
              {{ user.email }}
            </p>
          </div>
        </div>
        <div class="mt-4 flex flex-wrap items-center gap-2">
          <UButton
            v-if="manageable && state !== 'closed'"
            size="md"
            color="neutral"
            variant="outline"
            icon="i-lucide-pencil"
            @click="editing = true"
          >
            Edit
          </UButton>
          <UButton
            v-if="books"
            size="md"
            color="neutral"
            variant="ghost"
            icon="i-lucide-calendar-days"
            :to="`/admin/bookings?member=${user.id}`"
          >
            Bookings
          </UButton>
        </div>

        <InlineAlert
          v-if="state === 'requested'"
          class="mt-4"
          tone="missed"
          icon="i-lucide-shield-question"
          title="Asked for staff access"
        >
          <template v-if="session.isSuperAdmin.value">
            They registered as an admin. They can’t sign in until you approve or reject the request.
          </template>
          <template v-else>
            They registered as an admin. A super admin approves or rejects the request.
          </template>
          <template
            v-if="session.isSuperAdmin.value && user.emailVerifiedAt"
            #actions
          >
            <AdminPeopleRequestActions
              :user-id="user.id"
              :name="user.name"
              size="md"
              @decided="changed"
            />
          </template>
        </InlineAlert>
        <InlineAlert
          v-else-if="state !== 'active'"
          class="mt-4"
          :tone="ACCOUNT_STATE[state].tone"
          :icon="state === 'closed' ? 'i-lucide-archive' : state === 'suspended' ? 'i-lucide-user-x' : 'i-lucide-mail-question'"
          :title="state === 'closed' && user.deletedAt ? `Closed on ${fmtDay2(user.deletedAt)}` : ACCOUNT_STATE[state].label"
        >
          {{ ACCOUNT_STATE[state].hint }}
        </InlineAlert>
      </div>

      <UTabs
        v-model="tab"
        :items="tabs"
        :content="false"
        variant="link"
        size="sm"
        class="mt-4"
        :ui="{ list: 'px-3 border-b border-default', trigger: 'px-2' }"
      />

      <div
        v-if="tab === 'overview'"
        class="px-5 pt-3"
      >
        <PropertyList>
          <PropertyRow label="Role">
            {{ ROLE[user.role].label }}
            <span
              v-if="user.adminRequestStatus === 'REJECTED'"
              class="text-muted"
            >· admin request rejected</span>
          </PropertyRow>
          <PropertyRow label="State">
            <AdminPeopleAccountState :user="user" />
          </PropertyRow>
          <PropertyRow label="Email">
            <span
              v-if="user.emailVerifiedAt"
              class="inline-flex items-center gap-1.5"
            ><UIcon
              name="i-lucide-badge-check"
              class="size-3.5 text-muted"
            />Verified {{ fmtDay2(user.emailVerifiedAt) }}</span>
            <span
              v-else
              :class="TONE.missed.text"
            >Not verified</span>
          </PropertyRow>
          <PropertyRow label="Sign-in">
            {{ signIn }}
          </PropertyRow>
          <PropertyRow label="Telegram">
            <template v-if="user.linkedAccounts.telegram.linked">
              <UIcon
                name="i-lucide-send"
                class="size-3.5"
              />
              {{ user.linkedAccounts.telegram.username ? `@${user.linkedAccounts.telegram.username}` : 'Linked' }}
            </template>
            <span
              v-else
              class="text-muted"
            >Not linked</span>
          </PropertyRow>
          <PropertyRow label="Library card">
            <template v-if="user.linkedAccounts.external.length">
              <span
                v-for="link in user.linkedAccounts.external"
                :key="`${link.system}-${link.memberId}`"
                class="inline-flex items-center gap-1.5"
              >
                <span class="font-mono text-[12.5px] text-highlighted">{{ link.memberId }}</span>
                <span class="text-muted">· {{ eligibility(link.eligible) }}</span>
              </span>
            </template>
            <span
              v-else
              class="text-muted"
            >Not linked</span>
          </PropertyRow>
          <PropertyRow
            v-if="user.role === 'USER'"
            label="No-shows"
          >
            <span
              class="num"
              :class="user.noShowCount ? TONE.missed.text : ''"
            >{{ user.noShowCount }}</span>
          </PropertyRow>
          <PropertyRow label="Joined">
            {{ fmtDay2(user.createdAt) }}
          </PropertyRow>
        </PropertyList>

        <div
          v-if="books"
          class="mt-5 border-t border-default pt-4"
        >
          <div class="mb-3 flex items-baseline justify-between gap-3">
            <h3 class="font-semibold text-highlighted">
              Bookings
            </h3>
            <p class="text-xs text-muted">
              <span class="num">{{ user.bookings.total }}</span> in total
            </p>
          </div>
          <dl class="grid grid-cols-3 border-y border-default">
            <div
              v-for="(s, i) in stats"
              :key="s.label"
              class="px-3 py-2.5"
              :class="[i % 3 ? 'border-l border-default' : 'pl-0', i < 3 ? 'border-b border-default' : '']"
            >
              <dt class="text-caption text-muted">
                {{ s.label }}
              </dt>
              <dd class="num mt-0.5 text-[15px] font-medium text-highlighted">
                {{ s.value }}
              </dd>
            </div>
          </dl>
          <p
            v-if="user.bookings.favouritePlace"
            class="mt-3 text-toned"
          >
            Books most at <span class="text-highlighted">{{ user.bookings.favouritePlace.name }}</span>
            <span class="text-muted"> · {{ user.bookings.favouritePlace.bookings }} bookings</span>
          </p>
        </div>

        <div class="mt-5 border-t border-default pt-4">
          <AdminPeopleUserManage
            :user="user"
            @changed="changed"
          />
        </div>
      </div>

      <AdminPeopleUserSessions
        v-else-if="tab === 'sessions' && manageable"
        :user-id="user.id"
        :name="user.name"
        :version="version + own"
        @changed="changed"
      />
      <AdminPeopleUserAlerts
        v-else-if="tab === 'alerts'"
        :user-id="user.id"
        :version="version + own"
      />
      <AdminPeopleUserActivity
        v-else-if="tab === 'activity'"
        :user-id="user.id"
        :name="user.name"
        :version="version + own"
      />

      <AdminPeopleUserEditModal
        v-model:open="editing"
        :user="user"
        @saved="changed"
      />
    </div>
  </ConsolePanel>
</template>
