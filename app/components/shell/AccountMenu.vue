<script setup lang="ts">
/**
 * The avatar at the right of the member header: who is signed in, Account,
 * the theme (Light / Dark / System) and Sign out. A popover rather than a
 * menu so the theme control keeps normal keyboard operation.
 */
const session = useSession()
const user = computed(() => session.user.value)

const item = 'flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-[0.8125rem] text-default transition-colors duration-150 hover:bg-elevated focus-visible:outline-offset-[-2px]'
</script>

<template>
  <UPopover
    :content="{ align: 'end', side: 'bottom', sideOffset: 8 }"
    :ui="{ content: 'w-64 p-0' }"
  >
    <button
      type="button"
      class="grid size-10 place-items-center rounded-full md:size-8"
      aria-label="Account menu"
    >
      <UserAvatar :name="user?.name" />
    </button>

    <template #content="{ close }">
      <div class="flex items-center gap-3 px-3.5 py-3">
        <UserAvatar
          :name="user?.name"
          size="lg"
        />
        <div class="min-w-0">
          <p class="truncate text-[0.8125rem] font-semibold text-highlighted">
            {{ user?.name }}
          </p>
          <p class="truncate text-xs text-muted">
            {{ user?.email }}
          </p>
        </div>
      </div>

      <div class="border-t border-default p-1">
        <NuxtLink
          to="/account"
          :class="item"
          @click="close()"
        >
          <UIcon
            name="i-lucide-circle-user"
            class="size-4 flex-none text-muted"
          />
          Account
        </NuxtLink>
      </div>

      <div class="border-t border-default px-3.5 pt-2.5 pb-3">
        <p class="mb-2 text-caption text-muted">
          Theme
        </p>
        <ShellThemeToggle />
      </div>

      <div class="border-t border-default p-1">
        <button
          type="button"
          :class="item"
          @click="close(); session.logout()"
        >
          <UIcon
            name="i-lucide-log-out"
            class="size-4 flex-none text-muted"
          />
          Sign out
        </button>
      </div>
    </template>
  </UPopover>
</template>
