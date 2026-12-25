<script setup lang="ts">
/**
 * Account settings for members. A kept-alive tab: switching away and back
 * keeps open forms and the scroll position; each section refreshes quietly
 * when its data is older than 30 s.
 */
definePageMeta({ access: 'member', keepalive: true, scrollToTop: false })
useHead({ title: 'Account' })
useTabScroll()

const session = useSession()
</script>

<template>
  <div>
    <PageHeader title="Account">
      <template
        v-if="session.user.value"
        #meta
      >
        <span class="text-highlighted">{{ session.user.value.name }}</span>
        <span
          class="text-dimmed"
          aria-hidden="true"
        >·</span>
        <span class="break-all">{{ session.user.value.email }}</span>
      </template>
      <template #aside>
        <div class="flex flex-col items-end gap-2">
          <span class="text-caption text-muted">Theme</span>
          <ShellThemeToggle />
        </div>
      </template>
      <template #actions>
        <UButton
          color="neutral"
          variant="ghost"
          icon="i-lucide-log-out"
          @click="session.logout()"
        >
          Sign out
        </UButton>
      </template>
    </PageHeader>

    <AccountSettings class="mt-9 md:mt-12" />
  </div>
</template>
