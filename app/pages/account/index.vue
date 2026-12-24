<script setup lang="ts">
definePageMeta({ access: 'member' })
useHead({ title: 'Account' })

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
