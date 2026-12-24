<script setup lang="ts">
/** One account in the Users list: name, email, role, state, no-shows, age. Below md: name, state, age. */
import type { UserResponse } from '#shared/types/api'

defineProps<{ user: UserResponse, cols: string, selected: boolean }>()
const emit = defineEmits<{ select: [] }>()
</script>

<template>
  <ConsoleRow
    :cols="cols"
    :selected="selected"
    :aria-label="`${user.name}, ${user.email}`"
    @select="emit('select')"
  >
    <span class="flex min-w-0 items-center gap-2.5">
      <UserAvatar
        :name="user.name"
        :src="user.avatarUrl"
        size="xs"
      />
      <span class="truncate text-highlighted">{{ user.name }}</span>
    </span>
    <span class="hidden truncate md:block">{{ user.email }}</span>
    <span class="hidden truncate md:block">{{ ROLE[user.role].label }}</span>
    <AdminPeopleAccountState :user="user" />
    <span
      class="num hidden text-right md:block"
      :class="user.noShowCount ? 'text-toned' : 'text-muted'"
    >{{ user.noShowCount }}</span>
    <AdminPeopleAge
      :at="user.createdAt"
      class="text-right text-xs text-muted"
    />
  </ConsoleRow>
</template>
