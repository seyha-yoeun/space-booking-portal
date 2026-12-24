<script lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiClientScope, ApiClientWithKeyResponse, UpdateApiClientDto } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

/** CreateApiClientDto / UpdateApiClientDto: name trimmed, 1..100; scopes unique, from API_CLIENT_SCOPES. */
export const apiClientSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100, 'Use at most 100 characters'),
  scopes: z.array(z.enum(['places:read', 'identities:link', 'bookings:read', 'bookings:write']))
    .refine(v => new Set(v).size === v.length, 'Each scope can be given once'),
})
</script>

<script setup lang="ts">
/**
 * The API client panel (`?id=`): details from GET /admin/api-clients/:id, edit
 * name and scopes (PATCH), deactivate / activate (PATCH isActive), and rotate
 * the key (POST …/rotate-key; the new key is handed to the parent to show once).
 */
const props = defineProps<{ clientId: string | null, version: number, fallbackName?: string }>()
const emit = defineEmits<{ close: [], changed: [], rotated: [client: ApiClientWithKeyResponse] }>()

const own = ref(0)
const { data, error, status, pending, refresh } = useLoader(
  () => (props.clientId ? api.admin.apiClients.get(props.clientId) : Promise.resolve(null)),
  { watch: [() => props.clientId, () => props.version, own] },
)
watch(() => props.clientId, () => (data.value = null))
const client = computed(() => (data.value && data.value.id === props.clientId ? data.value : null))

type Form = z.output<typeof apiClientSchema>
const state = reactive<{ name: string, scopes: ApiClientScope[] }>({ name: '', scopes: [] })
const form = useTemplateRef('form')
watch(client, (c) => {
  if (c) Object.assign(state, { name: c.name, scopes: [...c.scopes] })
}, { immediate: true })

const dirty = computed(() => !!client.value && (
  state.name.trim() !== client.value.name
  || state.scopes.length !== client.value.scopes.length
  || state.scopes.some(s => !client.value!.scopes.includes(s))
))

const saving = ref(false)
const toast = useToast()
const confirm = useConfirm()
const { busy, run } = useAction()

function changed() {
  own.value++
  emit('changed')
}

async function save(e: FormSubmitEvent<Form>) {
  const c = client.value
  if (!c) return
  const dto: UpdateApiClientDto = {}
  if (e.data.name !== c.name) dto.name = e.data.name
  if (dirty.value) dto.scopes = e.data.scopes
  saving.value = true
  try {
    await api.admin.apiClients.update(c.id, dto)
    toast.add({ title: 'Client updated', color: 'success', icon: 'i-lucide-circle-check' })
    changed()
  }
  catch (err) {
    if (isApiError(err) && (err.statusCode === 409 || err.statusCode === 400)) {
      form.value?.setErrors([{ name: 'name', message: errorMessage(err) }])
    }
    else {
      toast.add({ title: 'Couldn’t save the client', description: errorMessage(err), color: 'error', icon: 'i-lucide-circle-alert' })
    }
    if (isApiError(err) && err.statusCode === 404) changed()
  }
  finally {
    saving.value = false
  }
}

async function setActive(active: boolean) {
  const c = client.value
  if (!c) return
  const ok = await confirm(active
    ? { title: `Activate ${c.name}?`, description: 'Requests with its current key are accepted again.', confirmLabel: 'Activate' }
    : { title: `Deactivate ${c.name}?`, description: 'Requests with its key are refused from now on. You can activate it again later; the key stays the same.', confirmLabel: 'Deactivate', destructive: true })
  if (!ok) return
  await run(() => api.admin.apiClients.update(c.id, { isActive: active }), { success: active ? 'Client activated' : 'Client deactivated' })
  changed()
}

async function rotate() {
  const c = client.value
  if (!c) return
  const ok = await confirm({
    title: `Rotate the key for ${c.name}?`,
    description: 'The current key stops working immediately. The partner must switch to the new key, which is shown once.',
    confirmLabel: 'Rotate key',
    destructive: true,
  })
  if (!ok) return
  const fresh = await run(() => api.admin.apiClients.rotate(c.id))
  changed()
  if (fresh) emit('rotated', fresh)
}
</script>

<template>
  <ConsolePanel
    :open="!!clientId"
    :link="clientId ? `/admin/api-clients?id=${clientId}` : undefined"
    title="API client"
    @close="emit('close')"
  >
    <template #crumb>
      <span>API clients</span>
      <span aria-hidden="true">/</span>
      <span class="truncate text-toned">{{ client?.name ?? fallbackName ?? 'Client' }}</span>
    </template>

    <div
      v-if="pending && !client"
      class="px-5 pt-5"
      aria-busy="true"
    >
      <span class="sr-only">Loading client…</span>
      <USkeleton class="h-6 w-48" />
      <USkeleton class="mt-2 h-3 w-28" />
      <div class="mt-6 flex flex-col gap-3">
        <div
          v-for="i in 4"
          :key="i"
          class="flex gap-3"
        >
          <USkeleton class="h-3 w-20" />
          <USkeleton class="h-3 w-40" />
        </div>
      </div>
    </div>
    <EmptyState
      v-else-if="status === 404"
      compact
      icon="i-lucide-plug-zap"
      title="Client not found"
      description="It may have been removed, or the link is wrong."
    />
    <ErrorState
      v-else-if="error"
      compact
      :message="error"
      :retrying="pending"
      @retry="refresh"
    />

    <div
      v-else-if="client"
      class="px-5 pt-5 pb-8"
    >
      <h2 class="truncate text-[20px] leading-7 font-semibold tracking-[-0.01em] text-highlighted">
        {{ client.name }}
      </h2>
      <p class="mt-0.5 text-toned">
        {{ client.scopes.length ? client.scopes.join(' · ') : 'No scopes' }}
      </p>

      <InlineAlert
        v-if="!client.isActive"
        class="mt-4"
        tone="ended"
        icon="i-lucide-ban"
        title="Deactivated"
      >
        Requests with this client’s key are refused.
        <template #actions>
          <UButton
            size="md"
            :loading="busy"
            @click="setActive(true)"
          >
            Activate
          </UButton>
        </template>
      </InlineAlert>

      <PropertyList class="mt-4">
        <PropertyRow label="State">
          <StatusMark
            :tone="client.isActive ? 'active' : 'ended'"
            :mark="client.isActive ? 'dot' : 'ban'"
          />
          {{ client.isActive ? 'Active' : 'Deactivated' }}
        </PropertyRow>
        <PropertyRow label="Key ID">
          <span class="font-mono text-[12.5px] text-highlighted">{{ client.keyPrefix }}</span>
          <span class="text-muted">· not secret</span>
        </PropertyRow>
        <PropertyRow label="Last used">
          <span
            v-if="client.lastUsedAt"
            class="font-mono text-[12.5px]"
          >{{ fmtStamp(client.lastUsedAt) }}</span>
          <span
            v-else
            class="text-muted"
          >Never</span>
        </PropertyRow>
        <PropertyRow label="Created">
          <span class="font-mono text-[12.5px]">{{ fmtStamp(client.createdAt) }}</span>
        </PropertyRow>
      </PropertyList>

      <section class="mt-5 border-t border-default pt-4">
        <h3 class="mb-3 font-semibold text-highlighted">
          Details
        </h3>
        <UForm
          ref="form"
          :schema="apiClientSchema"
          :state="state"
          class="flex flex-col gap-4"
          @submit="save"
        >
          <UFormField
            label="Name"
            name="name"
            required
          >
            <UInput
              v-model="state.name"
              size="md"
              class="w-full"
              autocomplete="off"
              :maxlength="100"
            />
          </UFormField>
          <UFormField
            label="Scopes"
            name="scopes"
            help="Changes apply to the next request the partner makes."
          >
            <AdminPeopleScopePicker v-model="state.scopes" />
          </UFormField>
          <div class="flex justify-end gap-2">
            <UButton
              v-if="dirty"
              color="neutral"
              variant="ghost"
              @click="Object.assign(state, { name: client.name, scopes: [...client.scopes] })"
            >
              Discard
            </UButton>
            <UButton
              type="submit"
              :loading="saving"
              :disabled="!dirty"
            >
              Save changes
            </UButton>
          </div>
        </UForm>
      </section>

      <section class="mt-5 border-t border-default pt-4">
        <h3 class="mb-1 font-semibold text-highlighted">
          Key
        </h3>
        <ul>
          <li class="flex items-center gap-3 border-b border-default py-2.5">
            <div class="min-w-0 flex-1">
              <p class="font-medium text-highlighted">
                Rotate key
              </p>
              <p class="mt-0.5 text-xs leading-[18px] text-muted">
                Issues a new key, shown once. The current key stops working immediately.
              </p>
            </div>
            <UButton
              size="sm"
              color="neutral"
              variant="outline"
              icon="i-lucide-refresh-cw"
              :disabled="busy"
              @click="rotate"
            >
              Rotate
            </UButton>
          </li>
          <li
            v-if="client.isActive"
            class="flex items-center gap-3 py-2.5"
          >
            <div class="min-w-0 flex-1">
              <p
                class="font-medium"
                :class="TONE.overdue.text"
              >
                Deactivate
              </p>
              <p class="mt-0.5 text-xs leading-[18px] text-muted">
                Refuses every request with this key until you activate it again.
              </p>
            </div>
            <UButton
              size="sm"
              color="error"
              variant="outline"
              icon="i-lucide-ban"
              :disabled="busy"
              @click="setActive(false)"
            >
              Deactivate
            </UButton>
          </li>
        </ul>
      </section>
    </div>
  </ConsolePanel>
</template>
