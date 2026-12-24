<script setup lang="ts">
/**
 * "Admin requests" view (SUPER_ADMIN): verified registrations asking for staff
 * access, oldest first (GET /auth/admin-requests), each with Approve / Reject.
 * The name opens the account panel.
 */
import type { AdminRequestResponse } from '#shared/types/api'

defineProps<{
  items: AdminRequestResponse[]
  selectedId: string | null
  cols: string
}>()
const emit = defineEmits<{ select: [id: string], decided: [] }>()
</script>

<template>
  <div>
    <div
      v-for="r in items"
      :key="r.id"
      class="grid min-h-[38px] items-center gap-x-2 border-b border-default px-4 py-1.5 whitespace-nowrap text-toned"
      :class="selectedId === r.id ? 'bg-accented shadow-[inset_2px_0_0_var(--ui-border-inverted)]' : ''"
      :style="{ gridTemplateColumns: cols }"
    >
      <button
        type="button"
        class="flex min-w-0 items-center gap-2.5 rounded-sm text-left outline-none focus-visible:ring-1 focus-visible:ring-inverted"
        :aria-label="`Open ${r.name}`"
        @click="emit('select', r.id)"
      >
        <UserAvatar
          :name="r.name"
          size="xs"
        />
        <span class="truncate text-highlighted hover:underline hover:underline-offset-2">{{ r.name }}</span>
      </button>
      <span class="hidden truncate md:block">{{ r.email }}</span>
      <AdminPeopleAge
        class="hidden text-xs text-muted md:block"
        :at="r.requestedAt"
        never="—"
      />
      <AdminPeopleRequestActions
        class="justify-self-end"
        :user-id="r.id"
        :name="r.name"
        @decided="emit('decided')"
      />
    </div>
  </div>
</template>
