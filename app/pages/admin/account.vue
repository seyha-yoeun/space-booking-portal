<script setup lang="ts">
definePageMeta({ layout: 'admin', access: 'staff' })
useHead({ title: 'Account settings' })

const session = useSession()
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader title="Account settings">
        <span
          v-if="session.user.value"
          class="truncate text-muted"
        >{{ session.user.value.email }}</span>
      </ConsoleHeader>
      <div class="min-h-0 flex-1 overflow-y-auto">
        <div class="mx-auto w-full max-w-[1000px] px-4 pt-6 pb-16 sm:px-8 sm:pt-8">
          <AccountSettings dense />
        </div>
      </div>
    </section>
  </div>
</template>
