<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { api } from '~/api'
import { useCodeCooldown } from '~/components/auth/ResendCode.vue'

definePageMeta({ layout: 'auth', access: 'guest' })
useHead({ title: 'Reset your password' })

const route = useRoute()
const state = reactive<ForgotPasswordForm>({ email: typeof route.query.email === 'string' ? route.query.email : '' })
const busy = ref(false)
const failure = ref<string | null>(null)
const { markSent } = useCodeCooldown('reset', toRef(state, 'email'))

async function onSubmit(event: FormSubmitEvent<ForgotPasswordForm>) {
  busy.value = true
  failure.value = null
  try {
    // Same answer whether or not the email has an account (no enumeration).
    await api.auth.forgotPassword(event.data.email)
    markSent(event.data.email)
    await navigateTo({ path: '/reset-password', query: { email: event.data.email } })
  }
  catch (e) {
    failure.value = errorMessage(e)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <AuthHeading
      title="Reset your password"
      description="Enter the email you sign in with. We’ll send a 6-digit code to set a new password."
    />

    <UForm
      :schema="forgotPasswordSchema"
      :state="state"
      :validate-on="['input']"
      class="mt-9 flex flex-col gap-5"
      @submit="onSubmit"
    >
      <UFormField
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
          autofocus
          class="w-full"
        />
      </UFormField>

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
        Send code
      </UButton>
    </UForm>

    <AuthFooter>
      Remembered it? <NuxtLink :to="{ path: '/login', query: state.email ? { email: state.email } : {} }">
        Sign in
      </NuxtLink>
    </AuthFooter>
  </div>
</template>
