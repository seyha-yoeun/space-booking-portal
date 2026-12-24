<script setup lang="ts">
/**
 * A status group of the bookings console: header with mark and total, its
 * rows, a pager when the group has more than one page, and its own loading,
 * empty and error states (one slow or failing group never blanks the list).
 */
import type { BookingResponse } from '#shared/types/api'
import type { GroupDef } from './model'

export interface GroupState {
  items: BookingResponse[]
  total: number | null
  page: number
  limit: number
  pending: boolean
  error: string | null
}

defineProps<{
  def: GroupDef
  state: GroupState
  now: Date
  selectedId?: string | null
  compact?: boolean
  showDay?: boolean
}>()

const open = defineModel<boolean>('open', { required: true })
defineEmits<{ 'select': [id: string], 'update:page': [page: number], 'retry': [] }>()
</script>

<template>
  <ConsoleGroup
    v-model:open="open"
    :title="def.title"
    :count="state.total"
    :status="def.status"
    :tone="def.tone"
    :mark="def.mark"
  >
    <LoadingRows
      v-if="state.pending && state.total === null"
      variant="console"
      :rows="2"
    />
    <div
      v-else-if="state.error && !state.items.length"
      class="flex items-center gap-3 border-b border-default px-4 py-2 text-xs"
      role="alert"
    >
      <UIcon
        name="i-lucide-circle-alert"
        class="size-3.5 flex-none text-error"
      />
      <span class="min-w-0 flex-1 truncate text-toned">{{ state.error }}</span>
      <UButton
        color="neutral"
        variant="ghost"
        size="xs"
        icon="i-lucide-rotate-ccw"
        :loading="state.pending"
        @click="$emit('retry')"
      >
        Try again
      </UButton>
    </div>
    <p
      v-else-if="!state.items.length"
      class="border-b border-default px-4 py-2.5 pl-[38px] text-muted"
    >
      None
    </p>
    <template v-else>
      <AdminBookingsRow
        v-for="b in state.items"
        :key="b.id"
        :booking="b"
        :now="now"
        :selected="selectedId === b.id"
        :compact="compact"
        :show-day="showDay"
        @select="$emit('select', b.id)"
      />
      <ListPager
        v-if="(state.total ?? 0) > state.limit"
        class="border-b border-default px-4 py-1"
        :page="state.page"
        :limit="state.limit"
        :total="state.total ?? 0"
        @update:page="$emit('update:page', $event)"
      />
    </template>
  </ConsoleGroup>
</template>
