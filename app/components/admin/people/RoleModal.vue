<script setup lang="ts">
/**
 * Create a role (POST /admin/roles) or rename one (PATCH /admin/roles/:id).
 * Names are trimmed and uppercased like the API does; 2..30 characters,
 * a letter first, then letters, digits and underscores. A taken name (409)
 * is shown on the field.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { RoleResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

const props = defineProps<{ role: RoleResponse | null }>()
const emit = defineEmits<{ saved: [role: RoleResponse] }>()
const open = defineModel<boolean>('open', { default: false })

// CreateRoleDto / UpdateRoleDto: normalizeRoleName, @Length(2, 30), ROLE_NAME_PATTERN.
const schema = z.object({
  name: z.string().trim().toUpperCase()
    .min(2, 'Use at least 2 characters')
    .max(30, 'Use at most 30 characters')
    .regex(/^[A-Z][A-Z0-9_]*$/, 'Start with a letter; use only letters, digits and underscores'),
})
type Form = z.output<typeof schema>

const state = reactive({ name: '' })
const form = useTemplateRef('form')
const busy = ref(false)
const toast = useToast()

watch(open, (v) => {
  if (v) state.name = props.role?.name ?? ''
})

async function submit(e: FormSubmitEvent<Form>) {
  if (props.role && e.data.name === props.role.name) {
    open.value = false
    return
  }
  busy.value = true
  try {
    const saved = props.role ? await api.admin.roles.rename(props.role.id, e.data.name) : await api.admin.roles.create(e.data.name)
    toast.add({ title: props.role ? 'Role renamed' : 'Role created', color: 'success', icon: 'i-lucide-circle-check' })
    open.value = false
    emit('saved', saved)
  }
  catch (err) {
    if (isApiError(err) && (err.statusCode === 409 || err.statusCode === 400)) {
      form.value?.setErrors([{ name: 'name', message: errorMessage(err) }])
    }
    else {
      toast.add({ title: props.role ? 'Couldn’t rename the role' : 'Couldn’t create the role', description: errorMessage(err), color: 'error', icon: 'i-lucide-circle-alert' })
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
    :title="role ? `Rename ${role.name}` : 'New role'"
    :description="role ? 'The new name applies everywhere the role is used.' : 'A name for a group of people, such as MANAGER.'"
    :ui="{ content: 'sm:max-w-sm' }"
  >
    <template #body>
      <UForm
        id="role-form"
        ref="form"
        :schema="schema"
        :state="state"
        @submit="submit"
      >
        <UFormField
          label="Name"
          name="name"
          required
          help="Saved in capitals: letters, digits and underscores, starting with a letter."
        >
          <UInput
            v-model="state.name"
            size="md"
            class="w-full"
            :ui="{ base: 'font-mono uppercase' }"
            autocomplete="off"
            spellcheck="false"
            :maxlength="30"
          />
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
        form="role-form"
        :loading="busy"
      >
        {{ role ? 'Rename' : 'Create role' }}
      </UButton>
    </template>
  </UModal>
</template>
