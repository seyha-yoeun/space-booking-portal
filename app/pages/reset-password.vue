<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { z } from 'zod'
import { api } from '~/api'
import { useCodeCooldown } from '~/components/auth/ResendCode.vue'

definePageMeta({ layout: 'auth', access: 'guest' })
useHead({ title: 'Set a new password' })

const route = useRoute()
const queryEmail = typeof route.query.email === 'string' ? route.query.email.trim() : ''

/** ResetPasswordDto plus a confirmation that never leaves the browser. */
const schema = resetPasswordSchema.extend({ confirm: z.string() })
  .refine(v => v.confirm === v.newPassword, { path: ['confirm'], message: 'The passwords don’t match' })
type ResetForm = z.infer<typeof schema>

const state = reactive<ResetForm>({ email: queryEmail, otp: '', newPassword: '', confirm: '' })
const form = useTemplateRef('form')
const busy = ref(false)
const resending = ref(false)
const done = ref(false)
const failure = ref<string | null>(null)
const resent = ref<string | null>(null)
const { availableAt, markSent } = useCodeCooldown('reset', toRef(state, 'email'))

async function onSubmit(event: FormSubmitEvent<ResetForm>) {
  busy.value = true
  failure.value = null
  try {
    await api.auth.resetPassword(event.data.email, event.data.otp, event.data.newPassword)
    done.value = true
  }
  catch (e) {
    if (isApiError(e) && e.statusCode === 401) {
      state.otp = ''
      form.value?.setErrors([{ name: 'otp', message: 'That code didn’t work. Codes expire after 10 minutes and allow 5 tries; send a new one if needed.' }])
    }
    else {
      failure.value = errorMessage(e)
    }
  }
  finally {
    busy.value = false
  }
}

async function resend() {
  const email = forgotPasswordSchema.safeParse({ email: state.email })
  if (!email.success) {
    await form.value?.validate({ name: 'email' }).catch(() => undefined)
    return
  }
  resending.value = true
  failure.value = null
  try {
    const res = await api.auth.forgotPassword(email.data.email)
    markSent(email.data.email)
    resent.value = res.message
  }
  catch (e) {
    failure.value = errorMessage(e)
  }
  finally {
    resending.value = false
  }
}
</script>

<template>
  <div>
    <template v-if="done">
      <AuthHeading
        icon="i-lucide-key-round"
        title="Password changed"
        description="For your security we signed you out on every device. Sign in with your new password."
      />
      <UButton
        :to="{ path: '/login', query: { email: state.email } }"
        size="lg"
        block
        trailing-icon="i-lucide-arrow-right"
        class="mt-9"
      >
        Sign in
      </UButton>
    </template>

    <template v-else>
      <AuthHeading title="New password">
        <template v-if="queryEmail">
          If <b class="font-medium break-words text-highlighted">{{ queryEmail }}</b> has an account, we sent a 6-digit code to it. Enter it with your new password.
        </template>
        <template v-else>
          Enter your email, the 6-digit code we sent you and your new password.
        </template>
      </AuthHeading>

      <UForm
        ref="form"
        :schema="schema"
        :state="state"
        :validate-on="['input']"
        class="mt-9 flex flex-col gap-5"
        @submit="onSubmit"
      >
        <UFormField
          v-if="!queryEmail"
          label="Email"
          name="email"
        >
          <UInput
            v-model="state.email"
            type="email"
            size="lg"
            autocomplete="username"
            autocapitalize="off"
            spellcheck="false"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="Code"
          name="otp"
        >
          <AuthCodeInput
            v-model="state.otp"
            :disabled="busy"
            :autofocus="!!queryEmail"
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
          />
        </UFormField>

        <UFormField
          label="Confirm new password"
          name="confirm"
        >
          <AuthPasswordInput
            v-model="state.confirm"
            autocomplete="new-password"
          />
        </UFormField>

        <p
          v-if="resent"
          class="text-[0.8125rem] text-muted"
          role="status"
        >
          {{ resent }}
        </p>

        <InlineAlert
          v-if="failure"
          tone="overdue"
          icon="i-lucide-circle-alert"
          :title="failure"
        />

        <UButton
          type="submit"
          size="lg"
          block
          trailing-icon="i-lucide-arrow-right"
          :loading="busy"
          class="mt-1"
        >
          Set new password
        </UButton>

        <AuthResendCode
          :available-at="availableAt"
          :busy="resending"
          @resend="resend"
        />
      </UForm>

      <AuthFooter>
        Remembered it? <NuxtLink :to="{ path: '/login', query: state.email ? { email: state.email } : {} }">
          Sign in
        </NuxtLink>
      </AuthFooter>
    </template>
  </div>
</template>
