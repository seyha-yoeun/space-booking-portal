<script setup lang="ts">
import type { MyProfileResponse } from '#shared/types/api'
import type { AccountIndexItem } from './SectionIndex.vue'
import { api } from '~/api'

/**
 * The account settings, shared by /account (member, light) and /admin/account
 * (staff console, `dense`). Loads GET /users/me once and shows only what the
 * role may use: Telegram alerts, the library card and the booking summary are
 * USER-only in the API (bookings are USER-only, so staff have nothing to sum up).
 */
withDefaults(defineProps<{ dense?: boolean }>(), { dense: false })

const route = useRoute()
const { data: profile, error, pending, refresh } = useLoader(() => api.me.get(), { revalidateOnActivate: true })
const member = computed(() => profile.value?.role === 'USER')

interface SectionDef extends AccountIndexItem { title: string, description: string, memberOnly?: boolean, danger?: boolean }
const SECTIONS: SectionDef[] = [
  { id: 'profile', label: 'Profile', title: 'Profile', description: '' },
  { id: 'email', label: 'Email', title: 'Email', description: 'Where we send booking confirmations and sign-in codes.' },
  { id: 'password', label: 'Password', title: 'Password', description: 'Changing it signs you out on every device, this one too.' },
  { id: 'devices', label: 'Devices', title: 'Signed-in devices', description: 'Sign out anywhere you don’t recognise.' },
  { id: 'alerts', label: 'Alerts', title: 'Alerts', description: 'Booking reminders on Telegram.', memberOnly: true },
  { id: 'library', label: 'Library card', title: 'Library card', description: 'Library places use it to check you’re in good standing.', memberOnly: true },
  { id: 'bookings', label: 'Your bookings', title: 'Your bookings', description: 'Everything you’ve booked since you joined.', memberOnly: true },
  { id: 'close', label: 'Close account', title: 'Close account', description: 'Leave Space Booking. Read what happens first.', danger: true },
]
const sections = computed(() => SECTIONS
  .filter(s => !s.memberOnly || member.value)
  .map((s) => {
    if (s.id === 'profile') return { ...s, description: member.value ? 'How you appear on bookings and at the front desk.' : 'How you appear to other staff in the console.' }
    if (s.id === 'email' && !member.value) return { ...s, description: 'Where we send sign-in codes and security notices.' }
    return s
  }))

function setProfile(p: MyProfileResponse) {
  profile.value = p
}

// Deep links (/account#alerts) land once the sections exist.
watch(profile, (p, before) => {
  if (!p || before || !route.hash) return
  void nextTick(() => document.getElementById(route.hash.slice(1))?.scrollIntoView({ block: 'start' }))
})
</script>

<template>
  <div
    class="grid"
    :class="dense
      ? 'xl:grid-cols-[168px_minmax(0,1fr)] xl:gap-x-14'
      : 'lg:grid-cols-[184px_minmax(0,1fr)] lg:gap-x-16'"
  >
    <div
      class="hidden"
      :class="dense ? 'xl:block' : 'lg:block'"
    >
      <AccountSectionIndex
        v-if="profile"
        :items="sections"
        :dense="dense"
      />
    </div>

    <div class="min-w-0 max-w-[720px]">
      <div
        v-if="pending && !profile"
        aria-busy="true"
      >
        <span class="sr-only">Loading your account…</span>
        <div
          v-for="i in 3"
          :key="i"
          class="border-t border-default"
          :class="dense ? 'pt-5 pb-9' : 'pt-6 pb-12'"
        >
          <USkeleton :class="dense ? 'h-4 w-24' : 'h-5 w-32'" />
          <USkeleton class="mt-2 h-3 w-64 max-w-full" />
          <div class="mt-6 flex max-w-[480px] flex-col gap-4">
            <USkeleton :class="dense ? 'h-8' : 'h-10'" />
            <USkeleton :class="dense ? 'h-8' : 'h-10'" />
          </div>
        </div>
      </div>

      <ErrorState
        v-else-if="error && !profile"
        title="Couldn’t load your account"
        :message="error"
        :compact="dense"
        :retrying="pending"
        class="border-t border-default"
        @retry="refresh"
      />

      <template v-else-if="profile">
        <AccountSection
          v-for="s in sections"
          :id="s.id"
          :key="s.id"
          :title="s.title"
          :description="s.description"
          :dense="dense"
          :danger="s.danger"
        >
          <AccountProfile
            v-if="s.id === 'profile'"
            :profile="profile"
            :dense="dense"
            @updated="setProfile"
          />
          <AccountEmail
            v-else-if="s.id === 'email'"
            :profile="profile"
            :dense="dense"
            @updated="setProfile"
          />
          <AccountPassword
            v-else-if="s.id === 'password'"
            :profile="profile"
            :dense="dense"
          />
          <AccountDevices
            v-else-if="s.id === 'devices'"
            :dense="dense"
          />
          <AccountTelegram
            v-else-if="s.id === 'alerts'"
            :dense="dense"
          />
          <AccountLibraryCard
            v-else-if="s.id === 'library'"
            :dense="dense"
          />
          <AccountBookingStats
            v-else-if="s.id === 'bookings'"
            :dense="dense"
          />
          <AccountClose
            v-else-if="s.id === 'close'"
            :profile="profile"
            :dense="dense"
          />
        </AccountSection>
      </template>
    </div>
  </div>
</template>
