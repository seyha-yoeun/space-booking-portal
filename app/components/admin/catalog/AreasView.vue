<script setup lang="ts">
/** The Areas tab: rows with seat counts; create, edit and delete through AreaModal. */
import type { AreaResponse, SeatResponse } from '#shared/types/api'

const props = defineProps<{
  placeId: string
  areas: AreaResponse[]
  seats: SeatResponse[]
  loading: boolean
  error: string | null
  retrying: boolean
}>()

const emit = defineEmits<{ saved: [area: AreaResponse], deleted: [areaId: string], stale: [], retry: [] }>()

const open = defineModel<boolean>('creating', { default: false })
const editing = ref<AreaResponse | null>(null)

const seatCounts = computed(() => {
  const counts: Record<string, number> = {}
  for (const s of props.seats) if (s.areaId) counts[s.areaId] = (counts[s.areaId] ?? 0) + 1
  return counts
})

function create() {
  editing.value = null
  open.value = true
}

function edit(area: AreaResponse) {
  editing.value = area
  open.value = true
}

const summary = computed(() => `${props.areas.length} ${props.areas.length === 1 ? 'area' : 'areas'}`)
</script>

<template>
  <ConsoleFilterBar :summary="loading || error ? undefined : summary">
    <UButton
      color="neutral"
      variant="outline"
      size="xs"
      icon="i-lucide-plus"
      :disabled="loading || !!error"
      @click="create"
    >
      New area
    </UButton>
  </ConsoleFilterBar>

  <div class="min-h-0 flex-1 overflow-y-auto">
    <LoadingRows
      v-if="loading"
      variant="console"
      :rows="4"
    />
    <ErrorState
      v-else-if="error"
      compact
      title="Couldn’t load the areas"
      :message="error"
      :retrying="retrying"
      @retry="emit('retry')"
    />
    <EmptyState
      v-else-if="!areas.length"
      compact
      icon="i-lucide-square-dashed"
      title="No areas yet"
      description="Areas group seats on the plan, such as “Quiet reading room” or “Window carrels”."
    >
      <UButton
        size="sm"
        icon="i-lucide-plus"
        @click="create"
      >
        New area
      </UButton>
    </EmptyState>
    <AdminCatalogAreaList
      v-else
      :areas="areas"
      :seat-counts="seatCounts"
      @edit="edit"
    />
    <p
      v-if="!loading && !error"
      class="flex max-w-2xl gap-2 px-4 py-4 text-xs leading-5 text-muted"
    >
      <UIcon
        name="i-lucide-eye-off"
        class="mt-0.5 size-3.5 flex-none"
      />
      <span>
        The API lists active areas only. An area you deactivate stays here until you leave the page; after that its
        seats appear under “Inactive area” on the plan, where it can be activated again.
      </span>
    </p>
  </div>

  <AdminCatalogAreaModal
    v-model:open="open"
    :place-id="placeId"
    :area="editing"
    :seat-count="editing ? (seatCounts[editing.id] ?? 0) : 0"
    @saved="a => emit('saved', a)"
    @deleted="id => emit('deleted', id)"
    @stale="emit('stale')"
  />
</template>
