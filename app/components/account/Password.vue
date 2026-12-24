<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { MyProfileResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

/**
 * PATCH /auth/change-password. The API then signs the account out on every
 * device, this one too: the BFF ends the session and the app returns to sign-in.
 * Accounts without a password (Google only) can set one through "Forgot password".
 */
const props = withDefaults(defineProps<{ profile: MyProfileResponse, dense?: boolean }>(), { dense: false })

const size = computed(() => (props.dense ? 'md' : 'lg'))
const schema = changePasswordSchema.extend({ confirm: z.string() })
  .refine(v => v.confirm === v.newPassword, { path: ['confirm'], message: 'The passwords don’t match' })
type PasswordForm = z.infer<typeof schema>

const state = reactive<PasswordForm>({ currentPassword: '', newPassword: '', confirm: '' })
const form = useTemplateRef('form')
const { busy, run } = useAction()

async function onSubmit(event: FormSubmitEvent<PasswordForm>) {
  await run(
    () => api.auth.changePassword(event.data.currentPassword, event.data.newPassword).catch((e: unknown) => {
      if (isApiError(e) && e.statusCode === 401) form.value?.setErrors([{ name: 'currentPassword', message: e.message }])
      throw e
    }),
    { success: 'Password changed', description: 'Sign in again with your new password.', error: 'Couldn’t change your password' },
  )
}
</script>

<template>
  <UForm
    v-if="profile.hasPassword"
    ref="form"
    :schema="schema"
    :state="state"
    :validate-on="['input']"
    class="flex max-w-[480px] flex-col"
    :class="dense ? 'gap-4' : 'gap-5'"
    @submit="onSubmit"
  >
    <UFormField
      label="Current password"
      name="currentPassword"
    >
      <AuthPasswordInput
        v-model="state.currentPassword"
        :size="size"
      />
    </UFormField>
    <UFormField
      label="New password"
      name="newPassword"
      help="At least 8 characters, at most 72 bytes (about 72 letters, fewer with emoji)."
    >
      <AuthPasswordInput
        v-model="state.newPassword"
        autocomplete="new-password"
        :size="size"
      />
    </UFormField>
    <UFormField
      label="Confirm new password"
      name="confirm"
    >
      <AuthPasswordInput
        v-model="state.confirm"
        autocomplete="new-password"
        :size="size"
      />
    </UFormField>
    <div>
      <UButton
        type="submit"
        :size="size"
        :loading="busy"
      >
        Change password
      </UButton>
    </div>
  </UForm>

  <div
    v-else
    class="max-w-[520px] text-toned"
    :class="dense ? '' : 'text-body'"
  >
    <p>
      You sign in with {{ profile.googleLinked ? 'Google' : 'a social account' }}, so this account has no password.
      To add one, sign out, choose <b class="font-medium text-highlighted">Forgot password?</b> on the sign-in screen and
      use <span class="break-words text-highlighted">{{ profile.email }}</span>. We’ll email you a code to set it.
    </p>
  </div>
</template>
