<script setup lang="ts">
/**
 * The Seats tab: the floor plan (areas as outlined rooms, xs tiles) or a dense
 * list for big places, with "Add seat" per area. Selection is the parent's
 * (it opens the side panel).
 */
import type { AreaResponse, SeatResponse } from '#shared/types/api'
import { api } from '~/api'
import { groupSeats } from './SeatPlan.vue'

const props = defineProps<{
  placeId: string
  areas: AreaResponse[]
  seats: SeatResponse[]
  selectedId: string | null
  view: 'plan' | 'list'
  loading: boolean
  error: string | null
  retrying: boolean
}>()

const emit = defineEmits<{
  'select': [seatId: string]
  'update:view': [view: 'plan' | 'list']
  'created': [seat: SeatResponse]
  'areaSaved': [area: AreaResponse]
  'newArea': []
  'retry': []
}>()

const groups = computed(() => groupSeats(props.areas, props.seats))
const off = computed(() => props.seats.filter(s => s.status !== 'ACTIVE').length)
const summary = computed(() => {
  const n = props.seats.length
  return `${n} ${n === 1 ? 'seat' : 'seats'}${off.value ? ` · ${off.value} out of service` : ''}`
})

const adding = ref(false)
const addArea = ref<string | null>(null)
function add(areaId: string | null) {
  addArea.value = areaId
  adding.value = true
}

const activation = useAction()
const activatingId = ref<string | null>(null)
async function activateArea(areaId: string) {
  activatingId.value = areaId
  const area = await activation.run(() => api.admin.areas.update(areaId, { isActive: true }), {
    success: a => `${a.name} is active again`,
    error: 'Couldn’t activate the area',
  })
  activatingId.value = null
  if (area) emit('areaSaved', area)
}

const VIEWS = [
  { value: 'plan' as const, label: 'Plan', icon: 'i-lucide-layout-grid' },
  { value: 'list' as const, label: 'List', icon: 'i-lucide-list' },
]
</script>

<template>
  <ConsoleFilterBar :summary="loading || error ? undefined : summary">
    <div
      role="group"
      aria-label="Show seats as"
      class="flex rounded-md border border-accented p-px"
    >
      <button
        v-for="v in VIEWS"
        :key="v.value"
        type="button"
        class="inline-flex h-[22px] items-center gap-1.5 rounded-[5px] px-2 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-1"
        :class="view === v.value ? 'bg-accented text-highlighted' : 'text-toned hover:text-default'"
        :aria-pressed="view === v.value"
        @click="emit('update:view', v.value)"
      >
        <UIcon
          :name="v.icon"
          class="size-3.5"
        />
        {{ v.label }}
      </button>
    </div>
    <UButton
      color="neutral"
      variant="outline"
      size="xs"
      icon="i-lucide-plus"
      :disabled="loading || !!error"
      @click="add(areas.find(a => a.isActive)?.id ?? null)"
    >
      Add seat
    </UButton>
  </ConsoleFilterBar>

  <div class="min-h-0 flex-1 overflow-y-auto">
    <div
      v-if="loading"
      class="p-4 sm:p-6"
    >
      <div class="grid gap-px overflow-hidden rounded-lg border border-accented md:grid-cols-2">
        <div
          v-for="i in 2"
          :key="i"
          class="px-5 pt-4 pb-5"
        >
          <USkeleton class="h-3.5 w-36" />
          <USkeleton class="mt-2 h-3 w-48" />
          <div class="mt-4 flex flex-wrap gap-1.5">
            <USkeleton
              v-for="j in 9"
              :key="j"
              class="size-10 rounded-md"
            />
          </div>
        </div>
      </div>
    </div>
    <ErrorState
      v-else-if="error"
      compact
      title="Couldn’t load the seats"
      :message="error"
      :retrying="retrying"
      @retry="emit('retry')"
    />
    <EmptyState
      v-else-if="!seats.length"
      compact
      icon="i-lucide-armchair"
      title="No seats yet"
      :description="areas.length
        ? 'Add seats to an area; members book them on the plan.'
        : 'Add areas first if seats are grouped in rooms or zones, or add seats straight away.'"
    >
      <UButton
        v-if="!areas.length"
        color="neutral"
        variant="outline"
        size="sm"
        @click="emit('newArea')"
      >
        New area
      </UButton>
      <UButton
        size="sm"
        icon="i-lucide-plus"
        @click="add(areas[0]?.id ?? null)"
      >
        Add seat
      </UButton>
    </EmptyState>
    <div
      v-else-if="view === 'plan'"
      class="p-4 sm:p-6"
    >
      <div class="mb-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-toned">
        <span class="inline-flex items-center gap-2"><i class="size-3.5 rounded-[3px] border border-accented" />Active</span>
        <span class="inline-flex items-center gap-2"><i class="flex size-3.5 items-center justify-center rounded-[3px] border border-dashed border-accented"><UIcon
          name="i-lucide-wrench"
          class="size-2 text-muted"
        /></i>Maintenance</span>
        <span class="inline-flex items-center gap-2"><i class="flex size-3.5 items-center justify-center rounded-[3px] border border-dashed border-accented"><UIcon
          name="i-lucide-circle-slash"
          class="size-2 text-muted"
        /></i>Unavailable</span>
        <span class="text-muted sm:ml-auto">Select a seat to edit it</span>
      </div>
      <AdminCatalogSeatPlan
        :groups="groups"
        :selected-id="selectedId"
        :busy-area-id="activatingId"
        @select="id => emit('select', id)"
        @add="add"
        @activate-area="activateArea"
      />
    </div>
    <AdminCatalogSeatList
      v-else
      :groups="groups"
      :selected-id="selectedId"
      @select="id => emit('select', id)"
      @add="add"
    />
  </div>

  <AdminCatalogAddSeatModal
    v-model:open="adding"
    :place-id="placeId"
    :areas="areas"
    :area-id="addArea"
    @created="seat => emit('created', seat)"
  />
</template>
