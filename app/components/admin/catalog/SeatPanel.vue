<script setup lang="ts">
/**
 * The selected seat, in the console's side panel: status (PATCH
 * /admin/seats/:id/status), label, area and features (PATCH /admin/seats/:id),
 * and delete (DELETE /admin/seats/:id, refused while someone is in the seat).
 */
import type { AreaResponse, SeatResponse, SeatStatus, UpdateSeatDto } from '#shared/types/api'
import { api } from '~/api'
import type { SeatFormValues } from './SeatForm.vue'

const props = defineProps<{
  seat: SeatResponse
  areas: AreaResponse[]
}>()

const emit = defineEmits<{
  updated: [seat: SeatResponse]
  deleted: [seatId: string]
  /** The server state differs from ours (a conflict): reload seats. */
  stale: []
}>()

const dirty = defineModel<boolean>('dirty', { default: false })

const confirm = useConfirm()
const status = useAction()
const save = useAction()
const removal = useAction()
const formId = useId()
const form = useTemplateRef<{ reset: () => void, labelError: (m: string) => void }>('form')

const area = computed(() => props.areas.find(a => a.id === props.seat.areaId) ?? null)
const where = computed(() => {
  if (area.value) return [area.value.name, area.value.floor ? `Floor ${area.value.floor}` : null].filter(Boolean).join(' · ')
  return props.seat.areaId ? 'Inactive area' : 'No area'
})

const STATUS_HELP: Record<SeatStatus, string> = {
  ACTIVE: 'Bookable. Members see it as free when nobody has it.',
  MAINTENANCE: 'Out of service for repairs. Members see it as out of service and can’t book it.',
  UNAVAILABLE: 'Taken out of use. Members see it as out of service and can’t book it.',
}

const STATUS_DONE: Record<SeatStatus, string> = { ACTIVE: 'active and bookable', MAINTENANCE: 'in maintenance', UNAVAILABLE: 'unavailable' }

async function changeStatus(next: SeatStatus) {
  const label = props.seat.label
  if (props.seat.status === 'ACTIVE') {
    const ok = await confirm({
      title: next === 'MAINTENANCE' ? `Put ${label} in maintenance?` : `Mark ${label} unavailable?`,
      description: `Members can’t book ${label} while it’s out of service. Its reserved bookings (not checked in yet) are cancelled now and those members get a cancellation alert. Anyone checked in keeps the seat.`,
      confirmLabel: next === 'MAINTENANCE' ? 'Put in maintenance' : 'Mark unavailable',
      cancelLabel: 'Keep it active',
      destructive: true,
    })
    if (!ok) return
  }
  const seat = await status.run(() => api.admin.seats.setStatus(props.seat.id, next), {
    success: s => `${s.label} is ${STATUS_DONE[s.status]}`,
    error: `Couldn’t change ${label}`,
  })
  if (seat) emit('updated', seat)
}

async function submit(values: SeatFormValues) {
  const dto: UpdateSeatDto = {}
  if (values.label !== props.seat.label) dto.label = values.label
  if (values.areaId !== props.seat.areaId) dto.areaId = values.areaId
  if (JSON.stringify(values.features) !== JSON.stringify(props.seat.features)) dto.features = values.features
  if (!Object.keys(dto).length) {
    form.value?.reset()
    return
  }
  let conflict: string | null = null
  const seat = await save.run(async () => {
    try {
      return await api.admin.seats.update(props.seat.id, dto)
    }
    catch (e) {
      if (isApiError(e) && e.statusCode === 409) conflict = e.message
      throw e
    }
  }, { success: s => `${s.label} saved`, error: 'Couldn’t save the seat' })
  if (seat) emit('updated', seat)
  else if (conflict && dto.label) form.value?.labelError(conflict)
}

async function remove() {
  const label = props.seat.label
  const ok = await confirm({
    title: `Delete seat ${label}?`,
    description: `${label} disappears from the plan. Its reserved bookings are cancelled and those members get a cancellation alert. It can’t be deleted while someone is checked in or overdue in it. The label can be used again.`,
    confirmLabel: `Delete ${label}`,
    cancelLabel: 'Keep it',
    destructive: true,
  })
  if (!ok) return
  let conflict = false
  const done = await removal.run(async () => {
    try {
      return await api.admin.seats.remove(props.seat.id)
    }
    catch (e) {
      conflict = isApiError(e) && (e.statusCode === 409 || e.statusCode === 404)
      throw e
    }
  }, { success: `Seat ${label} deleted`, error: `Couldn’t delete ${label}` })
  if (done) emit('deleted', props.seat.id)
  else if (conflict) emit('stale')
}
</script>

<template>
  <div class="px-5 pt-5 pb-8">
    <p class="flex min-w-0 items-baseline gap-2.5">
      <span class="font-mono text-[26px] leading-8 font-medium tracking-[-0.04em] text-highlighted">{{ seat.label }}</span>
      <span class="truncate text-sm text-toned">{{ where }}</span>
    </p>

    <section
      class="mt-5"
      aria-labelledby="seat-status-heading"
    >
      <h3
        id="seat-status-heading"
        class="mb-2 text-caption text-muted"
      >
        Status
      </h3>
      <AdminCatalogSeatStatusControl
        :status="seat.status"
        :busy="status.busy.value"
        @change="changeStatus"
      />
      <p class="mt-2 text-xs leading-[18px] text-muted">
        {{ STATUS_HELP[seat.status] }}
      </p>
    </section>

    <section class="mt-5 border-t border-default pt-4">
      <h3 class="mb-3 font-semibold text-highlighted">
        Seat
      </h3>
      <AdminCatalogSeatForm
        :id="formId"
        ref="form"
        v-model:dirty="dirty"
        :seat="seat"
        :areas="areas"
        :disabled="save.busy.value"
        compact
        @submit="submit"
      />
      <div class="mt-4 flex gap-2">
        <UButton
          type="submit"
          :form="formId"
          :loading="save.busy.value"
          :disabled="!dirty"
        >
          Save changes
        </UButton>
        <UButton
          v-if="dirty"
          color="neutral"
          variant="ghost"
          :disabled="save.busy.value"
          @click="form?.reset()"
        >
          Discard
        </UButton>
      </div>
    </section>

    <section class="mt-6 border-t border-default pt-4">
      <PropertyList>
        <PropertyRow label="Added">
          {{ fmtStamp(seat.createdAt) }}
        </PropertyRow>
        <PropertyRow label="Last changed">
          {{ fmtStamp(seat.updatedAt) }}
        </PropertyRow>
      </PropertyList>
    </section>

    <section class="mt-5 border-t border-default pt-4">
      <h3 class="font-semibold text-highlighted">
        Delete seat
      </h3>
      <p class="mt-1 text-xs leading-[18px] text-muted">
        Reserved bookings on it are cancelled. Not possible while someone is in the seat.
      </p>
      <UButton
        class="mt-3"
        color="error"
        variant="outline"
        icon="i-lucide-trash-2"
        :loading="removal.busy.value"
        @click="remove"
      >
        Delete {{ seat.label }}
      </UButton>
    </section>
  </div>
</template>
