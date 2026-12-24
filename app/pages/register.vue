<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { ROLE_IDS } from '#shared/domain'
import { api } from '~/api'
import { useCodeCooldown } from '~/components/auth/ResendCode.vue'

definePageMeta({ layout: 'auth', access: 'guest' })
useHead({ title: 'Create an account' })

const state = reactive<RegisterForm>({ name: '', email: '', password: '', roleId: ROLE_IDS.USER })
const staffRequest = computed({
  get: () => state.roleId === ROLE_IDS.ADMIN,
  set: (on: boolean) => (state.roleId = on ? ROLE_IDS.ADMIN : ROLE_IDS.USER),
})
const busy = ref(false)
const failure = ref<string | null>(null)
const { markSent } = useCodeCooldown('verify', toRef(state, 'email'))

async function onSubmit(event: FormSubmitEvent<RegisterForm>) {
  busy.value = true
  failure.value = null
  try {
    // Same answer whether or not the email already has an account (no enumeration).
    await api.auth.register(event.data)
    markSent(event.data.email)
    await navigateTo({
      path: '/verify-email',
      query: { email: event.data.email, ...(event.data.roleId === ROLE_IDS.ADMIN ? { staff: '1' } : {}) },
    })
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
      title="Create account"
      description="Reserve seats at libraries, cafés and study spaces, then check in with a QR pass."
    />

    <UForm
      :schema="registerSchema"
      :state="state"
      :validate-on="['input']"
      class="mt-9 flex flex-col gap-5"
      @submit="onSubmit"
    >
      <UFormField
        label="Name"
        name="name"
      >
        <UInput
          v-model="state.name"
          size="lg"
          autocomplete="name"
          autofocus
          class="w-full"
        />
      </UFormField>

      <UFormField
        label="Email"
        name="email"
        help="We send your verification code and booking confirmations here."
      >
        <UInput
          v-model="state.email"
          type="email"
          size="lg"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          class="w-full"
        />
      </UFormField>

      <UFormField
        label="Password"
        name="password"
        help="At least 8 characters, at most 72 bytes (about 72 letters, fewer with emoji)."
      >
        <AuthPasswordInput
          v-model="state.password"
          autocomplete="new-password"
        />
      </UFormField>

      <div class="border-t border-default pt-5">
        <UCheckbox
          v-model="staffRequest"
          label="I work here — request staff access"
          :description="staffRequest
            ? 'A super admin reviews your request after you verify your email. You can sign in once it’s approved; if it’s declined, you’ll use a member account.'
            : 'For library, café and coworking staff who run the front desk.'"
          :ui="{ label: 'text-sm font-medium text-highlighted', description: 'mt-0.5 text-[0.8125rem] leading-5 text-muted' }"
        />
      </div>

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
        {{ staffRequest ? 'Request staff access' : 'Create account' }}
      </UButton>
    </UForm>

    <AuthFooter>
      Already have an account? <NuxtLink to="/login">
        Sign in
      </NuxtLink>
    </AuthFooter>
  </div>
</template>
