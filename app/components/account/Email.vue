<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { MyProfileResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

/**
 * Current address and an email change: POST /users/me/email (with the
 * password when the account has one) mails a code to the new address, then
 * POST /users/me/email/confirm switches over. The API answers the same
 * whether or not the new address is free, so the code step follows the
 * address typed here, not whether the profile shows it as pending.
 */
const props = withDefaults(defineProps<{ profile: MyProfileResponse, dense?: boolean }>(), { dense: false })
const emit = defineEmits<{ updated: [profile: MyProfileResponse] }>()

const size = computed(() => (props.dense ? 'md' : 'lg'))
const session = useSession()
const requested = ref<string | null>(null)
const pending = computed(() => requested.value ?? props.profile.pendingEmail)
const step = ref<'idle' | 'request' | 'confirm'>(props.profile.pendingEmail ? 'confirm' : 'idle')
const notice = ref<string | null>(null)

// ── Request ──────────────────────────────────────────────────────────────
const requestSchema = computed(() => changeEmailSchema.extend({
  password: props.profile.hasPassword
    ? z.string().min(1, 'Enter your current password').max(200, 'Use at most 200 characters')
    : z.string().max(200).optional(),
}))
type RequestForm = z.infer<typeof changeEmailSchema>
const requestState = reactive<{ newEmail: string, password: string }>({ newEmail: '', password: '' })
const requestForm = useTemplateRef('requestForm')
const requesting = useAction()

function startRequest(prefill = '') {
  requestState.newEmail = prefill
  requestState.password = ''
  notice.value = null
  step.value = 'request'
}

async function onRequest(event: FormSubmitEvent<RequestForm>) {
  const { newEmail, password } = event.data
  const res = await requesting.run(
    () => api.me.requestEmailChange(newEmail, props.profile.hasPassword ? password : undefined).catch((e: unknown) => {
      if (isApiError(e) && e.statusCode === 401) requestForm.value?.setErrors([{ name: 'password', message: e.message }])
      throw e
    }),
    { error: 'Couldn’t start the change' },
  )
  if (!res) return
  requested.value = newEmail
  notice.value = res.message
  confirmState.otp = ''
  step.value = 'confirm'
}

// ── Confirm ──────────────────────────────────────────────────────────────
const confirmState = reactive<{ otp: string }>({ otp: '' })
const confirmForm = useTemplateRef('confirmForm')
const confirming = useAction()

async function confirm() {
  if (confirming.busy.value) return
  const parsed = confirmEmailChangeSchema.safeParse(confirmState)
  if (!parsed.success) {
    await confirmForm.value?.validate({}).catch(() => undefined)
    return
  }
  const updated = await confirming.run(
    () => api.me.confirmEmailChange(parsed.data.otp).catch((e: unknown) => {
      confirmState.otp = ''
      if (isApiError(e) && (e.statusCode === 400 || e.statusCode === 401)) {
        confirmForm.value?.setErrors([{ name: 'otp', message: 'That code didn’t work. Check the latest email, or send a new code.' }])
      }
      throw e
    }),
    { success: u => `Your email is now ${u.email}`, error: 'Couldn’t confirm the new address' },
  )
  if (!updated) return
  const user = session.user.value
  if (user) session.setUser({ ...user, email: updated.email, emailVerifiedAt: updated.emailVerifiedAt })
  requested.value = null
  notice.value = null
  step.value = 'idle'
  emit('updated', updated)
}

function cancel() {
  step.value = pending.value ? 'confirm' : 'idle'
}
</script>

<template>
  <div class="max-w-[480px]">
    <PropertyList
      :label-width="dense ? '120px' : '136px'"
      :class="dense ? '' : 'text-body'"
    >
      <PropertyRow label="Current address">
        <span class="break-words text-highlighted">{{ profile.email }}</span>
        <span
          v-if="profile.emailVerifiedAt"
          class="inline-flex items-center gap-1 text-[0.8125rem] text-muted"
        >
          <UIcon
            name="i-lucide-badge-check"
            class="size-3.5"
          />Verified
        </span>
      </PropertyRow>
      <PropertyRow
        v-if="pending && step !== 'request'"
        label="Waiting to confirm"
      >
        <span class="break-words">{{ pending }}</span>
      </PropertyRow>
    </PropertyList>

    <UButton
      v-if="step === 'idle'"
      color="neutral"
      variant="outline"
      :size="size"
      icon="i-lucide-mail"
      :class="dense ? 'mt-4' : 'mt-5'"
      @click="startRequest()"
    >
      Change email
    </UButton>

    <UForm
      v-else-if="step === 'request'"
      ref="requestForm"
      :schema="requestSchema"
      :state="requestState"
      :validate-on="['input']"
      class="flex flex-col border-t border-default"
      :class="dense ? 'mt-3 gap-4 pt-4' : 'mt-4 gap-5 pt-5'"
      @submit="onRequest"
    >
      <UFormField
        label="New email"
        name="newEmail"
        help="We’ll send a 6-digit code to this address."
      >
        <UInput
          v-model="requestState.newEmail"
          type="email"
          :size="size"
          autocomplete="email"
          autocapitalize="off"
          spellcheck="false"
          autofocus
          class="w-full"
        />
      </UFormField>
      <UFormField
        v-if="profile.hasPassword"
        label="Current password"
        name="password"
        help="To confirm it’s you."
      >
        <AuthPasswordInput
          v-model="requestState.password"
          :size="size"
        />
      </UFormField>
      <div class="flex items-center gap-2">
        <UButton
          type="submit"
          :size="size"
          :loading="requesting.busy.value"
        >
          Send code
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          :size="size"
          :disabled="requesting.busy.value"
          @click="cancel"
        >
          Cancel
        </UButton>
      </div>
    </UForm>

    <UForm
      v-else-if="pending"
      ref="confirmForm"
      :schema="confirmEmailChangeSchema"
      :state="confirmState"
      :validate-on="[]"
      class="flex flex-col border-t border-default"
      :class="dense ? 'mt-3 gap-4 pt-4' : 'mt-4 gap-5 pt-5'"
      @submit="confirm"
    >
      <p
        v-if="notice"
        class="text-[0.8125rem] text-muted"
        role="status"
      >
        {{ notice }}
      </p>
      <UFormField
        name="otp"
        :label="`Code sent to ${pending}`"
        :ui="{ label: 'break-words' }"
      >
        <AuthCodeInput
          v-model="confirmState.otp"
          :dense="dense"
          :disabled="confirming.busy.value"
          @complete="confirm"
        />
      </UFormField>
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          type="submit"
          :size="size"
          :loading="confirming.busy.value"
        >
          Confirm new email
        </UButton>
        <UButton
          color="neutral"
          variant="ghost"
          :size="size"
          :disabled="confirming.busy.value"
          @click="startRequest(pending)"
        >
          Send a new code or use another address
        </UButton>
      </div>
    </UForm>
  </div>
</template>
