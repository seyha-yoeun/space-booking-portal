<script setup lang="ts">
/**
 * New account (POST /admin/users). The API marks the email verified, sets a
 * password nobody knows and emails a password-reset code, so the person picks
 * their own password. Only a super admin may create admin accounts.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { AssignableRole, UserResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

const emit = defineEmits<{ created: [user: UserResponse] }>()
const open = defineModel<boolean>('open', { default: false })

const session = useSession()
const toast = useToast()

// CreateUserDto: name 1..100 without control characters; email @IsEmail, ≤ 255, lowercased.
const schema = z.object({
  name: nameSchema,
  email: emailSchema.pipe(z.string().max(255, 'Use at most 255 characters')).transform(v => v.toLowerCase()),
  role: z.enum(['USER', 'ADMIN']),
})
type Form = z.output<typeof schema>

const state = reactive<{ name: string, email: string, role: AssignableRole }>({ name: '', email: '', role: 'USER' })
const form = useTemplateRef('form')
const busy = ref(false)

watch(open, (v) => {
  if (!v) return
  Object.assign(state, { name: '', email: '', role: 'USER' })
})

const roles = [
  { value: 'USER', label: 'Member', description: 'Books seats in the member app.' },
  { value: 'ADMIN', label: 'Admin', description: 'Runs the staff console: members, bookings, places.' },
]

async function submit(e: FormSubmitEvent<Form>) {
  busy.value = true
  try {
    const user = await api.admin.users.create({
      name: e.data.name,
      email: e.data.email,
      ...(session.isSuperAdmin.value ? { role: e.data.role } : {}),
    })
    toast.add({
      title: 'Account created',
      description: `We emailed ${user.email} a code to set their password.`,
      color: 'success',
      icon: 'i-lucide-circle-check',
    })
    open.value = false
    emit('created', user)
  }
  catch (err) {
    // Email taken (409) and validation (400) belong next to the field.
    if (isApiError(err) && (err.statusCode === 409 || err.statusCode === 400)) {
      form.value?.setErrors([{ name: 'email', message: errorMessage(err) }])
    }
    else {
      toast.add({ title: 'Couldn’t create the account', description: errorMessage(err), color: 'error', icon: 'i-lucide-circle-alert' })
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
    title="New account"
    description="For someone who can’t register themselves, or a new staff member."
    :ui="{ content: 'sm:max-w-md' }"
  >
    <template #body>
      <UForm
        id="create-account"
        ref="form"
        :schema="schema"
        :state="state"
        class="flex flex-col gap-4"
        @submit="submit"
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
          label="Email"
          name="email"
          required
        >
          <UInput
            v-model="state.email"
            size="md"
            class="w-full"
            type="email"
            inputmode="email"
            autocomplete="off"
            spellcheck="false"
          />
        </UFormField>
        <UFormField
          v-if="session.isSuperAdmin.value"
          label="Role"
          name="role"
        >
          <URadioGroup
            v-model="state.role"
            :items="roles"
            variant="table"
            size="sm"
          />
        </UFormField>
        <div class="flex gap-2.5 rounded-lg border border-accented px-3 py-2.5 text-xs leading-[18px] text-toned">
          <UIcon
            name="i-lucide-key-round"
            class="mt-px size-4 flex-none text-muted"
          />
          <p>
            The email address is marked as verified. We email them a one-time code to set their own password;
            if it runs out, they can use “Forgot password” on the sign-in screen for a new one.
          </p>
        </div>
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
        form="create-account"
        :loading="busy"
      >
        Create account
      </UButton>
    </template>
  </UModal>
</template>
