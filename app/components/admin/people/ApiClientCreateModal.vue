<script setup lang="ts">
/**
 * New API client (POST /admin/api-clients): a name and its scopes. The answer
 * carries the full key once; the parent shows it in ApiKeyDialog.
 * A duplicate name (409) is shown on the field.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { ApiClientScope, ApiClientWithKeyResponse } from '#shared/types/api'
import type { z } from 'zod'
import { api } from '~/api'
import { apiClientSchema } from './ApiClientPanel.vue'

const emit = defineEmits<{ created: [client: ApiClientWithKeyResponse] }>()
const open = defineModel<boolean>('open', { default: false })

type Form = z.output<typeof apiClientSchema>
const state = reactive<{ name: string, scopes: ApiClientScope[] }>({ name: '', scopes: [] })
const form = useTemplateRef('form')
const busy = ref(false)
const toast = useToast()

watch(open, (v) => {
  if (v) Object.assign(state, { name: '', scopes: [] })
})

async function submit(e: FormSubmitEvent<Form>) {
  busy.value = true
  try {
    const client = await api.admin.apiClients.create(e.data.name, e.data.scopes)
    open.value = false
    emit('created', client)
  }
  catch (err) {
    if (isApiError(err) && (err.statusCode === 409 || err.statusCode === 400)) {
      form.value?.setErrors([{ name: 'name', message: errorMessage(err) }])
    }
    else {
      toast.add({ title: 'Couldn’t create the client', description: errorMessage(err), color: 'error', icon: 'i-lucide-circle-alert' })
    }
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="New API client"
    description="A key for a partner system, such as a library management system."
    :ui="{ content: 'sm:max-w-lg' }"
  >
    <template #body>
      <UForm
        id="api-client-create"
        ref="form"
        :schema="apiClientSchema"
        :state="state"
        class="flex flex-col gap-4"
        @submit="submit"
      >
        <UFormField
          label="Name"
          name="name"
          required
          help="Who uses the key. Names are unique."
        >
          <UInput
            v-model="state.name"
            size="md"
            class="w-full"
            autocomplete="off"
            placeholder="LibraFlow LMS"
            :maxlength="100"
          />
        </UFormField>
        <UFormField
          label="Scopes"
          name="scopes"
          help="Give only what the partner needs. Reserved scopes are accepted but no route uses them yet."
        >
          <AdminPeopleScopePicker v-model="state.scopes" />
        </UFormField>
      </UForm>
    </template>
    <template #footer>
      <UButton
        color="neutral"
        variant="ghost"
        @click="open = false"
      >
        Cancel
      </UButton>
      <UButton
        type="submit"
        form="api-client-create"
        :loading="busy"
      >
        Create and show key
      </UButton>
    </template>
  </UModal>
</template>
