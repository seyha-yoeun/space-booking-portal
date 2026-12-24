<script setup lang="ts">
/**
 * One place in the console: Seats (plan + side panel), Areas, Hours, Booking
 * rules, Details. Tab, selected seat and seat view live in the URL. GET reads
 * return active places only, so an inactive place shows PlaceUnavailable.
 */
import type { DropdownMenuItem } from '@nuxt/ui'
import { useEventListener } from '@vueuse/core'
import type { AreaResponse, PageResponse, PlaceDetailResponse, SeatResponse } from '#shared/types/api'
import { api } from '~/api'

definePageMeta({ layout: 'admin', access: 'staff' })

type Tab = 'seats' | 'areas' | 'hours' | 'rules' | 'details'
const TABS: Tab[] = ['seats', 'areas', 'hours', 'rules', 'details']

const route = useRoute()
const router = useRouter()
const confirm = useConfirm()

const placeId = computed(() => String(route.params.placeId))
const queryText = (key: string) => (typeof route.query[key] === 'string' ? route.query[key] : '')
const tab = computed<Tab>({
  get: () => ((TABS as string[]).includes(queryText('tab')) ? queryText('tab') as Tab : 'seats'),
  set: v => router.push({ query: { ...route.query, tab: v === 'seats' ? undefined : v, seat: undefined } }),
})
const view = computed<'plan' | 'list'>({
  get: () => (queryText('view') === 'list' ? 'list' : 'plan'),
  set: v => router.replace({ query: { ...route.query, view: v === 'list' ? 'list' : undefined } }),
})
const selectedSeatId = computed(() => queryText('seat') || null)
function selectSeat(id: string | null) {
  router.replace({ query: { ...route.query, seat: id ?? undefined } })
}

// ── Place ──────────────────────────────────────────────────────────────────
const placeLoad = useLoader(() => api.places.get(placeId.value), { watch: [placeId] })
const place = shallowRef<PlaceDetailResponse | null>(null)
watch(placeLoad.data, v => (place.value = v))
useHead({ title: () => (place.value ? `${place.value.name} · Places & seats` : 'Places & seats') })

const unavailable = computed(() => !place.value && placeLoad.status.value === 404)

// ── Areas and seats (all pages: the API serves at most 100 per page) ───────
async function allPages<T>(load: (page: number) => Promise<PageResponse<T>>): Promise<T[]> {
  const first = await load(1)
  const items = [...first.items]
  for (let p = 2; p <= Math.ceil(first.total / first.limit); p++) items.push(...(await load(p)).items)
  return items
}

const floorLoad = useLoader(async () => {
  const [areas, seats] = await Promise.all([
    allPages(page => api.places.areas(placeId.value, { page, limit: 100 })),
    allPages(page => api.places.seats(placeId.value, { page, limit: 100 })),
  ])
  return { areas, seats }
}, { immediate: false })
// Areas and seats 404 like the place when it is inactive, so they load once the place has.
watch(() => placeLoad.data.value?.id, (id) => {
  if (id) floorLoad.refresh()
}, { immediate: true })

const areas = ref<AreaResponse[]>([])
/** Areas deactivated on this page: the API stops listing them, so they are kept here until the page is left. */
const inactiveAreas = ref<AreaResponse[]>([])
const seats = ref<SeatResponse[]>([])
watch(floorLoad.data, (v) => {
  if (!v) return
  areas.value = v.areas
  seats.value = v.seats
  inactiveAreas.value = inactiveAreas.value.filter(a => !v.areas.some(x => x.id === a.id))
})
const allAreas = computed(() => [...areas.value, ...inactiveAreas.value])
const floorLoading = computed(() => floorLoad.pending.value && !floorLoad.data.value)

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some(x => x.id === item.id) ? list.map(x => (x.id === item.id ? item : x)) : [...list, item]
}

function onAreaSaved(area: AreaResponse) {
  if (area.isActive) {
    areas.value = upsert(areas.value, area).sort((a, b) => a.name.localeCompare(b.name))
    inactiveAreas.value = inactiveAreas.value.filter(a => a.id !== area.id)
  }
  else {
    areas.value = areas.value.filter(a => a.id !== area.id)
    inactiveAreas.value = upsert(inactiveAreas.value, area)
  }
}
function onAreaDeleted(id: string) {
  areas.value = areas.value.filter(a => a.id !== id)
  inactiveAreas.value = inactiveAreas.value.filter(a => a.id !== id)
}

const selectedSeat = computed(() => seats.value.find(s => s.id === selectedSeatId.value) ?? null)
function onSeatUpdated(seat: SeatResponse) {
  seats.value = upsert(seats.value, seat)
}
function onSeatCreated(seat: SeatResponse) {
  seats.value = [...seats.value, seat]
  selectSeat(seat.id)
}
function onSeatDeleted(id: string) {
  seats.value = seats.value.filter(s => s.id !== id)
  dirty.value = false
  selectSeat(null)
}

function onPlaceSaved(p: PlaceDetailResponse) {
  const reactivated = !place.value?.isActive && p.isActive
  place.value = p
  if (reactivated || !floorLoad.data.value) floorLoad.refresh()
}

// ── Unsaved changes ────────────────────────────────────────────────────────
const dirty = ref(false)
async function mayDiscard(): Promise<boolean> {
  if (!dirty.value) return true
  const ok = await confirm({
    title: 'Discard unsaved changes?',
    description: 'Your edits here haven’t been saved yet.',
    confirmLabel: 'Discard changes',
    cancelLabel: 'Keep editing',
    destructive: true,
  })
  if (ok) dirty.value = false
  return ok
}
onBeforeRouteLeave(() => mayDiscard())
onBeforeRouteUpdate((to, from) => {
  const moved = to.params.placeId !== from.params.placeId || to.query.tab !== from.query.tab || to.query.seat !== from.query.seat
  return moved ? mayDiscard() : true
})
useEventListener(window, 'beforeunload', (e: BeforeUnloadEvent) => {
  if (dirty.value) e.preventDefault()
})

// ── Header actions ─────────────────────────────────────────────────────────
const stateAction = useAction()
const removal = useAction()

async function setActive(active: boolean) {
  const p = place.value
  if (!p) return
  const ok = await confirm(active
    ? {
        title: `Activate ${p.name}?`,
        description: 'Members can find it and book its seats right away, inside its opening hours.',
        confirmLabel: 'Activate',
        cancelLabel: 'Not now',
      }
    : {
        title: `Deactivate ${p.name}?`,
        description: 'Members can no longer see or book it. All its reserved bookings are cancelled and those members are alerted; checked-in members keep their seats. While it’s inactive the API doesn’t list it, so it opens here from its link only.',
        confirmLabel: 'Deactivate',
        cancelLabel: 'Keep it active',
        destructive: true,
      })
  if (!ok) return
  const updated = await stateAction.run(() => api.admin.places.update(p.id, { isActive: active }), {
    success: u => (u.isActive ? `${u.name} is active` : `${u.name} is inactive`),
    error: active ? 'Couldn’t activate the place' : 'Couldn’t deactivate the place',
  })
  if (updated) onPlaceSaved(updated)
}

async function removePlace() {
  const p = place.value
  if (!p) return
  const ok = await confirm({
    title: `Delete ${p.name}?`,
    description: 'It disappears for members and staff, with its areas and seats. All its reserved bookings are cancelled and those members are alerted; checked-in members keep their seats until they check out. There is no undo here.',
    confirmLabel: 'Delete place',
    cancelLabel: 'Keep it',
    destructive: true,
  })
  if (!ok) return
  const done = await removal.run(() => api.admin.places.remove(p.id), { success: `${p.name} deleted`, error: 'Couldn’t delete the place' })
  if (done) {
    dirty.value = false
    await navigateTo('/admin/places')
  }
}

const toast = useToast()
async function copyLink() {
  await navigator.clipboard.writeText(new URL(`/admin/places/${placeId.value}`, window.location.origin).toString())
  toast.add({ title: 'Link copied', icon: 'i-lucide-link', color: 'neutral' })
}

const moreItems = computed<DropdownMenuItem[][]>(() => [
  [{ label: 'Copy link', icon: 'i-lucide-link', onSelect: copyLink }],
  [{ label: 'Delete place…', icon: 'i-lucide-trash-2', color: 'error', onSelect: removePlace }],
])

const tabItems = computed(() => [
  { value: 'seats' as const, label: 'Seats', count: floorLoad.data.value ? seats.value.length : null },
  { value: 'areas' as const, label: 'Areas', count: floorLoad.data.value ? areas.value.length : null },
  { value: 'hours' as const, label: 'Hours' },
  { value: 'rules' as const, label: 'Booking rules' },
  { value: 'details' as const, label: 'Details' },
])

const creatingArea = ref(false)
function newArea() {
  tab.value = 'areas'
  creatingArea.value = true
}
</script>

<template>
  <div class="flex h-full min-h-0">
    <section class="flex min-w-0 flex-1 flex-col">
      <ConsoleHeader :title="place?.name ?? (unavailable ? 'Place' : '')">
        <template v-if="place">
          <UTooltip
            :text="`${PLACE_TYPE[place.type].label} · ${place.isActive ? 'Active' : 'Inactive'}`"
            :content="{ side: 'bottom' }"
          >
            <span class="mr-1 hidden items-center gap-1.5 whitespace-nowrap text-muted md:inline-flex">
              <UIcon
                :name="PLACE_TYPE[place.type].icon"
                class="size-3.5"
              />
              <span class="sr-only 2xl:not-sr-only">{{ PLACE_TYPE[place.type].label }}</span>
              <span
                v-if="!place.isActive"
                class="rounded-[5px] bg-elevated px-1.5 text-xs text-default"
              >Inactive</span>
              <span
                v-else
                class="sr-only 2xl:not-sr-only"
              >· Active</span>
            </span>
          </UTooltip>
          <span
            class="mr-1 hidden h-4 w-px bg-accented md:block"
            aria-hidden="true"
          />
          <ConsoleViewTabs
            v-model="tab"
            :items="tabItems"
            class="hidden md:flex"
          />
        </template>
        <USkeleton
          v-else-if="placeLoad.pending.value"
          class="h-3.5 w-48"
        />
        <template
          v-if="place"
          #actions
        >
          <UButton
            color="neutral"
            variant="outline"
            size="sm"
            :icon="place.isActive ? 'i-lucide-eye-off' : 'i-lucide-eye'"
            :loading="stateAction.busy.value"
            @click="setActive(!place.isActive)"
          >
            <span class="hidden sm:inline">{{ place.isActive ? 'Deactivate' : 'Activate' }}</span>
            <span class="sr-only sm:hidden">{{ place.isActive ? 'Deactivate place' : 'Activate place' }}</span>
          </UButton>
          <UDropdownMenu
            :items="moreItems"
            :content="{ align: 'end' }"
          >
            <UButton
              color="neutral"
              variant="outline"
              size="sm"
              icon="i-lucide-ellipsis"
              square
              aria-label="More actions"
              :loading="removal.busy.value"
            />
          </UDropdownMenu>
        </template>
      </ConsoleHeader>

      <div
        v-if="place"
        class="flex h-10 flex-none items-center overflow-x-auto border-b border-default px-3 [scrollbar-width:none] md:hidden"
      >
        <ConsoleViewTabs
          v-model="tab"
          :items="tabItems"
        />
      </div>

      <InlineAlert
        v-if="place && !place.isActive"
        tone="ended"
        icon="i-lucide-eye-off"
        title="Inactive: hidden from members"
        class="mx-4 mt-3 flex-none sm:mx-6"
      >
        Edits still save. The API doesn’t read inactive places, so after you leave this page it opens from its link only,
        until you activate it.
      </InlineAlert>

      <template v-if="place">
        <AdminCatalogSeatsView
          v-if="tab === 'seats'"
          v-model:view="view"
          :place-id="place.id"
          :areas="allAreas"
          :seats="seats"
          :selected-id="selectedSeatId"
          :loading="floorLoading"
          :error="floorLoad.data.value ? null : floorLoad.error.value"
          :retrying="floorLoad.pending.value"
          @select="id => selectSeat(id === selectedSeatId ? null : id)"
          @created="onSeatCreated"
          @area-saved="onAreaSaved"
          @new-area="newArea"
          @retry="floorLoad.refresh()"
        />
        <AdminCatalogAreasView
          v-else-if="tab === 'areas'"
          v-model:creating="creatingArea"
          :place-id="place.id"
          :areas="allAreas"
          :seats="seats"
          :loading="floorLoading"
          :error="floorLoad.data.value ? null : floorLoad.error.value"
          :retrying="floorLoad.pending.value"
          @saved="onAreaSaved"
          @deleted="onAreaDeleted"
          @stale="floorLoad.refresh()"
          @retry="floorLoad.refresh()"
        />
        <div
          v-else
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <AdminCatalogHoursEditor
            v-if="tab === 'hours'"
            v-model:dirty="dirty"
            :place="place"
            @saved="onPlaceSaved"
          />
          <AdminCatalogPolicyEditor
            v-else-if="tab === 'rules'"
            v-model:dirty="dirty"
            :place="place"
            @saved="onPlaceSaved"
          />
          <AdminCatalogDetailsEditor
            v-else
            v-model:dirty="dirty"
            :place="place"
            @saved="onPlaceSaved"
          />
        </div>
      </template>

      <div
        v-else
        class="min-h-0 flex-1 overflow-y-auto"
      >
        <div
          v-if="placeLoad.pending.value"
          class="p-4 sm:p-6"
        >
          <LoadingRows
            variant="tiles"
            :rows="18"
          />
        </div>
        <AdminCatalogPlaceUnavailable
          v-else-if="unavailable"
          :place-id="placeId"
          @activated="onPlaceSaved"
        />
        <ErrorState
          v-else-if="placeLoad.error.value"
          title="Couldn’t load this place"
          :message="placeLoad.error.value"
          :retrying="placeLoad.pending.value"
          @retry="placeLoad.refresh()"
        />
      </div>
    </section>

    <ConsolePanel
      :open="tab === 'seats' && !!selectedSeat"
      :link="selectedSeat ? `/admin/places/${placeId}?seat=${selectedSeat.id}` : undefined"
      title="Seat"
      @close="selectSeat(null)"
    >
      <template #crumb>
        <span class="truncate">Seats</span><span>/</span><span class="font-mono text-toned">{{ selectedSeat?.label }}</span>
      </template>
      <AdminCatalogSeatPanel
        v-if="selectedSeat"
        :key="selectedSeat.id"
        v-model:dirty="dirty"
        :seat="selectedSeat"
        :areas="allAreas"
        @updated="onSeatUpdated"
        @deleted="onSeatDeleted"
        @stale="floorLoad.refresh()"
      />
    </ConsolePanel>
  </div>
</template>
