<script setup lang="ts">
/**
 * The bookings filter bar: sentences as chips ("Date is Fri 4 Dec", "Place is
 * any", "Status is…", "Member is…", "Seat is…"), an "Add filter" menu, and the
 * summary on the right. Date and place are always shown; the seat chip appears
 * once a place is chosen; status and member when set or being added.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import { useDebounceFn } from '@vueuse/core'
import type { BookingStatus, UserResponse } from '#shared/types/api'
import { api } from '~/api'
import { useBookingDirectory } from './data'
import type { FilterOption } from './FilterMenu.vue'
import type { BookingFilters } from './model'

type ChipKey = 'date' | 'place' | 'status' | 'member' | 'seat'

const props = defineProps<{
  filters: BookingFilters
  /** The date chip may be cleared (every view but Today). */
  dateClearable: boolean
  summary?: string
}>()

const emit = defineEmits<{ update: [patch: Partial<BookingFilters>] }>()

const openChip = ref<ChipKey | null>(null)
const adding = ref<ChipKey | null>(null)
const directory = useBookingDirectory()

function chipOpen(key: ChipKey) {
  return computed({
    get: () => openChip.value === key,
    set: (v: boolean) => {
      openChip.value = v ? key : openChip.value === key ? null : openChip.value
      if (!v && adding.value === key) adding.value = null
    },
  })
}
const dateOpen = chipOpen('date')
const placeOpen = chipOpen('place')
const statusOpen = chipOpen('status')
const memberOpen = chipOpen('member')
const seatOpen = chipOpen('seat')

/** Opens a chip's popover once the menu that asked for it has closed and returned focus. */
function add(key: ChipKey) {
  adding.value = key
  setTimeout(() => (openChip.value = key), 80)
}
defineExpose({ add })

const addItems = computed<DropdownMenuItem[]>(() => [
  { label: 'Date', icon: 'i-lucide-calendar', onSelect: () => add('date') },
  { label: 'Place', icon: 'i-lucide-map-pin', onSelect: () => add('place') },
  { label: 'Status', icon: 'i-lucide-circle-dashed', onSelect: () => add('status') },
  { label: 'Member', icon: 'i-lucide-user', onSelect: () => add('member') },
  ...(props.filters.place ? [{ label: 'Seat', icon: 'i-lucide-armchair', onSelect: () => add('seat') }] : []),
])

// Place
const places = useLoader(() => api.places.list({ limit: 100 }))
const placeOptions = computed<FilterOption[]>(() => (places.data.value?.items ?? []).map(p => ({ value: p.id, label: p.name, icon: PLACE_TYPE[p.type].icon })))
const placeName = computed(() => {
  const id = props.filters.place
  if (!id) return null
  return places.data.value?.items.find(p => p.id === id)?.name ?? directory.place(id)?.name ?? 'Unknown place'
})

// Seat (of the chosen place)
const seats = useLoader(
  () => (props.filters.place ? api.places.seats(props.filters.place, { limit: 100 }) : Promise.resolve(null)),
  { watch: [() => props.filters.place] },
)
const seatOptions = computed<FilterOption[]>(() => (seats.data.value?.items ?? []).map(s => ({ value: s.id, label: s.label })))
const seatLabel = computed(() => {
  const id = props.filters.seat
  if (!id) return null
  return seats.data.value?.items.find(s => s.id === id)?.label ?? (seats.pending.value ? '…' : 'Unknown seat')
})

// Status
const STATUS_ORDER: BookingStatus[] = ['CHECKOUT_OVERDUE', 'CHECKED_IN', 'PENDING', 'EXPIRED', 'COMPLETED', 'CANCELLED']
const statusOptions: FilterOption[] = STATUS_ORDER.map(s => ({ value: s, label: BOOKING_STATUS[s].staff }))

// Member (search GET /admin/users?q=)
const memberTerm = ref('')
const memberResults = ref<UserResponse[]>([])
const memberSearching = ref(false)
const memberError = ref<string | null>(null)
let memberSeq = 0
const searchMembers = useDebounceFn(async (q: string) => {
  const id = ++memberSeq
  try {
    const page = await api.admin.users.list({ q, limit: 8, sortBy: 'name', order: 'ASC' })
    if (id === memberSeq) {
      memberResults.value = page.items
      memberError.value = null
    }
  }
  catch (e) {
    if (id === memberSeq) memberError.value = errorMessage(e)
  }
  finally {
    if (id === memberSeq) memberSearching.value = false
  }
}, 250)
watch(memberTerm, (q) => {
  const term = q.trim()
  if (!term) {
    memberSeq++
    memberResults.value = []
    memberSearching.value = false
    return
  }
  memberSearching.value = true
  void searchMembers(term)
})
const memberOptions = computed<FilterOption[]>(() => memberResults.value.map(u => ({
  value: u.id,
  label: u.name,
  suffix: u.email,
})))
watch(() => props.filters.member, (id) => {
  if (id) void directory.ensureUsers([id])
}, { immediate: true })
const memberName = computed(() => {
  const id = props.filters.member
  if (!id) return null
  const u = directory.user(id)
  return u ? u.name : u === null ? 'Unknown member' : '…'
})
const memberEmpty = computed(() => {
  if (memberError.value) return memberError.value
  return memberTerm.value.trim() ? (memberSearching.value ? 'Searching…' : 'No one matches') : 'Type a name or email'
})
</script>

<template>
  <ConsoleFilterBar :summary="summary">
    <AdminBookingsFilterDate
      v-model:open="dateOpen"
      :model-value="filters.date ?? null"
      :clearable="dateClearable"
      @update:model-value="emit('update', { date: $event ?? undefined })"
    />
    <AdminBookingsFilterMenu
      v-model:open="placeOpen"
      label="Place is"
      :display="placeName"
      :model-value="filters.place"
      :options="placeOptions"
      :loading="places.pending.value"
      :empty-text="places.error.value ?? 'No places'"
      placeholder="Find a place…"
      @update:model-value="emit('update', { place: $event ?? undefined, seat: undefined })"
    />
    <AdminBookingsFilterMenu
      v-if="filters.place"
      v-model:open="seatOpen"
      label="Seat is"
      :display="seatLabel"
      :model-value="filters.seat"
      :options="seatOptions"
      :loading="seats.pending.value"
      :empty-text="seats.error.value ?? 'No seats'"
      placeholder="Find a seat…"
      @update:model-value="emit('update', { seat: $event ?? undefined })"
    />
    <AdminBookingsFilterMenu
      v-if="filters.status || adding === 'status'"
      v-model:open="statusOpen"
      label="Status is"
      :display="filters.status ? BOOKING_STATUS[filters.status].staff : null"
      :model-value="filters.status"
      :options="statusOptions"
      placeholder="Status…"
      @update:model-value="emit('update', { status: ($event as BookingStatus | null) ?? undefined })"
    />
    <AdminBookingsFilterMenu
      v-if="filters.member || adding === 'member'"
      v-model:open="memberOpen"
      v-model:search-term="memberTerm"
      label="Member is"
      :display="memberName"
      :model-value="filters.member"
      :options="memberOptions"
      :loading="memberSearching"
      :empty-text="memberEmpty"
      placeholder="Name or email…"
      remote
      @update:model-value="emit('update', { member: $event ?? undefined })"
    />
    <UDropdownMenu
      :items="addItems"
      :content="{ align: 'start', onCloseAutoFocus: (e: Event) => e.preventDefault() }"
    >
      <UButton
        color="neutral"
        variant="outline"
        size="xs"
        icon="i-lucide-plus"
        square
        aria-label="Add filter"
      />
    </UDropdownMenu>
  </ConsoleFilterBar>
</template>
