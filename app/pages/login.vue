<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'

definePageMeta({ layout: 'auth', access: 'guest' })
useHead({ title: 'Sign in' })

const route = useRoute()
const session = useSession()
const now = useNow(1000)

const state = reactive<LoginForm>({
  email: typeof route.query.email === 'string' ? route.query.email : '',
  password: '',
})
const busy = ref(false)

type Problem
  = | { kind: 'credentials' | 'suspended' | 'other', message: string }
    | { kind: 'unverified', email: string }
    | { kind: 'pending' }
    | { kind: 'throttled', until: number | null }
const problem = ref<Problem | null>(null)

const waitSeconds = computed(() => {
  const p = problem.value
  if (p?.kind !== 'throttled' || p.until === null) return 0
  return Math.max(0, Math.ceil((p.until - now.value.getTime()) / 1000))
})
const throttled = computed(() => problem.value?.kind === 'throttled' && (problem.value.until === null || waitSeconds.value > 0))

/** The API's answers after a correct password (src/auth/services/auth.service.ts login()). */
function classify(e: unknown, email: string): Problem {
  if (!isApiError(e)) return { kind: 'other', message: errorMessage(e) }
  if (e.statusCode === 429) return { kind: 'throttled', until: e.retryAfter ? Date.now() + e.retryAfter * 1000 : null }
  if (/not verified/i.test(e.message)) return { kind: 'unverified', email }
  if (e.statusCode === 403 && /awaiting approval/i.test(e.message)) return { kind: 'pending' }
  if (e.statusCode === 403 && /suspended/i.test(e.message)) return { kind: 'suspended', message: e.message }
  if (e.statusCode === 401) return { kind: 'credentials', message: e.message }
  return { kind: 'other', message: errorMessage(e) }
}

async function onSubmit(event: FormSubmitEvent<LoginForm>) {
  if (throttled.value) return
  busy.value = true
  problem.value = null
  try {
    await session.login(event.data)
  }
  catch (e) {
    problem.value = classify(e, event.data.email)
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div>
    <AuthHeading
      title="Sign in"
      description="Book a seat and check in with your phone."
    />

    <UForm
      :schema="loginSchema"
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

      <UFormField
        label="Password"
        name="password"
      >
        <template #hint>
          <NuxtLink
            :to="{ path: '/forgot-password', query: state.email ? { email: state.email } : {} }"
            class="text-[0.8125rem] text-toned underline-offset-4 hover:text-highlighted hover:underline"
          >
            Forgot password?
          </NuxtLink>
        </template>
        <AuthPasswordInput v-model="state.password" />
      </UFormField>

      <div
        v-if="problem"
        aria-live="polite"
      >
        <InlineAlert
          v-if="problem.kind === 'unverified'"
          tone="reserved"
          icon="i-lucide-mail"
          title="Verify your email first"
        >
          We sent a 6-digit code when you registered. Enter it to finish setting up your account.
          <template #actions>
            <UButton
              :to="{ path: '/verify-email', query: { email: problem.email } }"
              color="neutral"
              variant="outline"
              trailing-icon="i-lucide-arrow-right"
            >
              Verify email
            </UButton>
          </template>
        </InlineAlert>
        <InlineAlert
          v-else-if="problem.kind === 'pending'"
          tone="missed"
          title="Your staff access request is waiting"
        >
          A super admin reviews every request for staff access. You can sign in once it’s approved; if it’s declined, you’ll sign in as a member.
        </InlineAlert>
        <InlineAlert
          v-else-if="problem.kind === 'throttled'"
          tone="missed"
          icon="i-lucide-timer"
          :title="waitSeconds > 0 ? `Too many attempts, try again in ${waitSeconds} s` : problem.until === null ? 'Too many attempts, please wait a moment' : 'You can try again now'"
        />
        <InlineAlert
          v-else
          tone="overdue"
          icon="i-lucide-circle-alert"
          :title="problem.message"
        >
          <template v-if="problem.kind === 'suspended'">
            Ask the staff at the place where you book to look into it.
          </template>
        </InlineAlert>
      </div>

      <UButton
        type="submit"
        size="lg"
        block
        trailing-icon="i-lucide-arrow-right"
        :loading="busy"
        :disabled="throttled"
        class="mt-1"
      >
        Sign in
      </UButton>
    </UForm>

    <AuthFooter>
      New to Space Booking? <NuxtLink to="/register">
        Create an account
      </NuxtLink>
    </AuthFooter>
  </div>
</template>
