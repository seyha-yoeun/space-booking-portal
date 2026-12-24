<script setup lang="ts">
import { api } from '~/api'
import { useCodeCooldown } from '~/components/auth/ResendCode.vue'

definePageMeta({ layout: 'auth', access: 'guest' })
useHead({ title: 'Verify your email' })

const route = useRoute()
const queryEmail = typeof route.query.email === 'string' ? route.query.email.trim() : ''
const staffRequest = route.query.staff === '1'

const state = reactive<VerifyEmailForm>({ email: queryEmail, otp: '' })
const form = useTemplateRef('form')
const busy = ref(false)
const resending = ref(false)
const verified = ref(false)
const failure = ref<string | null>(null)
const resent = ref<string | null>(null)
const { availableAt, markSent } = useCodeCooldown('verify', toRef(state, 'email'))

async function verify() {
  if (busy.value) return
  const result = verifyEmailSchema.safeParse(state)
  if (!result.success) {
    await form.value?.validate({}).catch(() => undefined)
    return
  }
  busy.value = true
  failure.value = null
  try {
    await api.auth.verifyEmail(result.data.email, result.data.otp)
    verified.value = true
  }
  catch (e) {
    state.otp = ''
    // 401 is the same for a wrong, expired or used-up code and an unknown email (no enumeration).
    const message = isApiError(e) && e.statusCode === 401
      ? 'That code didn’t work. Codes expire after 10 minutes and allow 5 tries; send a new one if needed.'
      : errorMessage(e)
    form.value?.setErrors([{ name: 'otp', message }])
    if (!isApiError(e) || e.statusCode !== 401) failure.value = message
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
    const res = await api.auth.resendOtp(email.data.email)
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
    <template v-if="verified">
      <AuthHeading
        icon="i-lucide-mail-check"
        title="Email verified"
      >
        <template v-if="staffRequest">
          A super admin will now review your request for staff access. You can sign in once it’s approved.
        </template>
        <template v-else>
          Your account is ready. Sign in to find a seat.
        </template>
      </AuthHeading>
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
      <AuthHeading
        title="Check your email"
        :caption="staffRequest ? 'Staff access request' : undefined"
      >
        <template v-if="queryEmail">
          Enter the 6-digit code we sent to <b class="font-medium break-words text-highlighted">{{ queryEmail }}</b>. It expires after 10 minutes.
        </template>
        <template v-else>
          Enter your email and the 6-digit code from your verification email.
        </template>
      </AuthHeading>

      <UForm
        ref="form"
        :schema="verifyEmailSchema"
        :state="state"
        :validate-on="[]"
        class="mt-9 flex flex-col gap-5"
        @submit="verify"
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
            autocomplete="email"
            autocapitalize="off"
            spellcheck="false"
            class="w-full"
          />
        </UFormField>

        <UFormField
          label="Verification code"
          name="otp"
        >
          <AuthCodeInput
            v-model="state.otp"
            :disabled="busy"
            :autofocus="!!queryEmail"
            @complete="verify"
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
        >
          Verify email
        </UButton>

        <AuthResendCode
          :available-at="availableAt"
          :busy="resending"
          @resend="resend"
        />
      </UForm>

      <AuthFooter>
        Wrong address? <NuxtLink to="/register">
          Register again
        </NuxtLink> or <NuxtLink to="/login">
          sign in
        </NuxtLink>
      </AuthFooter>
    </template>
  </div>
</template>
