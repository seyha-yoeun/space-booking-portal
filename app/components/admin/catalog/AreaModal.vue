<script lang="ts">
import { z } from 'zod'
import type { Form, FormSubmitEvent } from '@nuxt/ui'
import type { AreaResponse, CreateAreaDto, UpdateAreaDto } from '#shared/types/api'
import { api } from '~/api'

/** Mirrors CreateAreaDto / UpdateAreaDto: name 1..100 and floor 1..30 after trimming, description up to 2000. */
export const areaSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100, 'Use at most 100 characters'),
  floor: z.string().trim().max(30, 'Use at most 30 characters'),
  description: z.string().max(2000, 'Use at most 2000 characters'),
  isActive: z.boolean(),
})
</script>

<script setup lang="ts">
/**
 * Create (POST /admin/places/:placeId/areas) or edit (PATCH /admin/areas/:id)
 * an area; delete it (DELETE /admin/areas/:id, refused while it has seats).
 */

const props = defineProps<{
  placeId: string
  /** null: a new area. */
  area: AreaResponse | null
  seatCount: number
}>()

const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ saved: [area: AreaResponse], deleted: [areaId: string], stale: [] }>()

const form = useTemplateRef<Form<typeof areaSchema>>('form')
const formId = useId()
const confirm = useConfirm()
const save = useAction()
const removal = useAction()

const state = reactive({ name: '', floor: '', description: '', isActive: true })
watch(open, (v) => {
  if (!v) return
  Object.assign(state, {
    name: props.area?.name ?? '',
    floor: props.area?.floor ?? '',
    description: props.area?.description ?? '',
    isActive: props.area?.isActive ?? true,
  })
}, { immediate: true })

function createDto(v: z.output<typeof areaSchema>): CreateAreaDto {
  return { name: v.name, isActive: v.isActive, ...(v.floor ? { floor: v.floor } : {}), ...(v.description.trim() ? { description: v.description.trim() } : {}) }
}

function updateDto(a: AreaResponse, v: z.output<typeof areaSchema>): UpdateAreaDto {
  const dto: UpdateAreaDto = {}
  const floor = v.floor || null
  const description = v.description.trim() || null
  if (v.name !== a.name) dto.name = v.name
  if (floor !== a.floor) dto.floor = floor
  if (description !== a.description) dto.description = description
  if (v.isActive !== a.isActive) dto.isActive = v.isActive
  return dto
}

async function submit(e: FormSubmitEvent<z.output<typeof areaSchema>>) {
  const current = props.area
  const dto = current ? updateDto(current, e.data) : null
  if (current && dto && !Object.keys(dto).length) {
    open.value = false
    return
  }
  let conflict: string | null = null
  const area = await save.run(async () => {
    try {
      return current && dto ? await api.admin.areas.update(current.id, dto) : await api.admin.areas.create(props.placeId, createDto(e.data))
    }
    catch (err) {
      if (isApiError(err) && err.statusCode === 409) conflict = err.message
      throw err
    }
  }, { success: a => (current ? `${a.name} saved` : `${a.name} added`), error: current ? 'Couldn’t save the area' : 'Couldn’t add the area' })
  if (area) {
    open.value = false
    emit('saved', area)
  }
  else if (conflict && /name/i.test(conflict)) form.value?.setErrors([{ name: 'name', message: conflict }], 'name')
}

async function remove() {
  const a = props.area
  if (!a) return
  const ok = await confirm({
    title: `Delete ${a.name}?`,
    description: props.seatCount
      ? `${a.name} still has ${props.seatCount} ${props.seatCount === 1 ? 'seat' : 'seats'}. Move them to another area or delete them first; the API refuses to delete an area with seats.`
      : `${a.name} disappears from the plan for members and staff. No bookings are affected: it has no seats.`,
    confirmLabel: 'Delete area',
    cancelLabel: 'Keep it',
    destructive: true,
  })
  if (!ok) return
  let conflict = false
  const done = await removal.run(async () => {
    try {
      return await api.admin.areas.remove(a.id)
    }
    catch (err) {
      conflict = isApiError(err) && (err.statusCode === 409 || err.statusCode === 404)
      throw err
    }
  }, { success: `${a.name} deleted`, error: `Couldn’t delete ${a.name}` })
  if (done) {
    open.value = false
    emit('deleted', a.id)
  }
  else if (conflict) emit('stale')
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="area ? `Edit ${area.name}` : 'New area'"
    :description="area ? undefined : 'A room or zone that groups seats on the plan, such as “Quiet reading room”.'"
    :ui="{ content: 'sm:max-w-lg', footer: 'justify-between' }"
  >
    <template #body>
      <UForm
        :id="formId"
        ref="form"
        :schema="areaSchema"
        :state="state"
        :disabled="save.busy.value"
        class="grid gap-5"
        @submit="submit"
      >
        <div class="grid gap-4 sm:grid-cols-[minmax(0,1fr)_120px]">
          <UFormField
            label="Name"
            name="name"
            required
          >
            <UInput
              v-model="state.name"
              maxlength="100"
              placeholder="Quiet reading room"
              class="w-full"
            />
          </UFormField>
          <UFormField
            label="Floor"
            name="floor"
            hint="Optional"
          >
            <UInput
              v-model="state.floor"
              maxlength="30"
              placeholder="2"
              class="w-full"
            />
          </UFormField>
        </div>
        <UFormField
          label="Description"
          name="description"
          hint="Optional"
          help="Shown under the area name on members’ plan, e.g. “Silent study, no calls”."
        >
          <UTextarea
            v-model="state.description"
            :rows="2"
            maxlength="2000"
            autoresize
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="isActive"
          :help="state.isActive
            ? 'Shown on members’ plan.'
            : 'Hidden from members’ plan, and the API stops listing it. Its seats stay bookable: put them in maintenance to stop bookings.'"
        >
          <USwitch
            v-model="state.isActive"
            label="Active"
          />
        </UFormField>
      </UForm>
    </template>
    <template #footer>
      <UButton
        v-if="area"
        color="error"
        variant="ghost"
        icon="i-lucide-trash-2"
        :loading="removal.busy.value"
        :disabled="save.busy.value"
        @click="remove"
      >
        Delete
      </UButton>
      <span v-else />
      <div class="flex gap-2">
        <UButton
          color="neutral"
          variant="ghost"
          :disabled="save.busy.value"
          @click="open = false"
        >
          Cancel
        </UButton>
        <UButton
          type="submit"
          :form="formId"
          :loading="save.busy.value"
        >
          {{ area ? 'Save area' : 'Add area' }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
