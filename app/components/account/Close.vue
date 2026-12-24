<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { MyProfileResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

/**
 * Close the account (DELETE /users/me): pending bookings are cancelled and
 * every device is signed out; the email stays reserved and staff can restore
 * it. 409 while a seat is in use. The password is asked for when the account has one.
 */
const props = withDefaults(defineProps<{ profile: MyProfileResponse, dense?: boolean }>(), { dense: false })

const open = ref(false)
const blocked = ref<string | null>(null)
const schema = computed(() => z.object({
  password: props.profile.hasPassword
    ? z.string().min(1, 'Enter your password').max(200, 'Use at most 200 characters')
    : z.string().max(200).optional(),
}))
const state = reactive<{ password: string }>({ password: '' })
const form = useTemplateRef('form')
const { busy, run } = useAction()

const consequences = computed(() => [
  props.profile.role === 'USER' ? 'Your upcoming bookings are cancelled and the seats released.' : null,
  'You’re signed out on every device.',
  'Your email stays reserved, so it can’t be used for a new account. Staff can restore this one if you change your mind.',
].filter((line): line is string => !!line))

function show() {
  state.password = ''
  blocked.value = null
  open.value = true
}

async function onSubmit(event: FormSubmitEvent<{ password?: string }>) {
  blocked.value = null
  const done = await run(
    () => api.me.close(props.profile.hasPassword ? event.data.password : undefined).catch((e: unknown) => {
      if (isApiError(e) && e.statusCode === 401) form.value?.setErrors([{ name: 'password', message: e.message }])
      else if (isApiError(e) && e.statusCode === 409) blocked.value = e.message
      throw e
    }),
    { success: 'Your account is closed', error: 'Couldn’t close your account' },
  )
  if (done) open.value = false
}
</script>

<template>
  <div class="max-w-[560px]">
    <ul
      class="flex flex-col gap-1.5 text-toned"
      :class="dense ? '' : 'text-body'"
    >
      <li
        v-for="line in consequences"
        :key="line"
        class="flex gap-2.5"
      >
        <span
          class="mt-[0.6em] size-1 flex-none rounded-full bg-[currentColor] opacity-60"
          aria-hidden="true"
        />{{ line }}
      </li>
    </ul>
    <UButton
      color="error"
      variant="outline"
      :size="dense ? 'md' : 'lg'"
      :class="dense ? 'mt-4' : 'mt-5'"
      @click="show"
    >
      Close account…
    </UButton>

    <UModal
      v-model:open="open"
      title="Close your account?"
      description="This signs you out everywhere straight away."
      :dismissible="!busy"
      :ui="{ content: 'sm:max-w-md' }"
    >
      <template #body>
        <UForm
          id="close-account-form"
          ref="form"
          :schema="schema"
          :state="state"
          :validate-on="['input']"
          class="flex flex-col gap-4"
          @submit="onSubmit"
        >
          <ul class="flex flex-col gap-1.5 text-[0.8125rem] leading-5 text-toned">
            <li
              v-for="line in consequences"
              :key="line"
              class="flex gap-2.5"
            >
              <span
                class="mt-2 size-1 flex-none rounded-full bg-[currentColor] opacity-60"
                aria-hidden="true"
              />{{ line }}
            </li>
          </ul>
          <InlineAlert
            v-if="blocked"
            tone="overdue"
            title="You’re checked in to a seat"
          >
            {{ blocked }}
          </InlineAlert>
          <UFormField
            v-if="profile.hasPassword"
            label="Password"
            name="password"
            help="To confirm it’s you."
          >
            <AuthPasswordInput
              v-model="state.password"
              size="md"
              autofocus
            />
          </UFormField>
        </UForm>
      </template>
      <template #footer>
        <UButton
          color="neutral"
          variant="ghost"
          :disabled="busy"
          @click="open = false"
        >
          Keep my account
        </UButton>
        <UButton
          type="submit"
          form="close-account-form"
          color="error"
          variant="outline"
          :loading="busy"
        >
          Close account
        </UButton>
      </template>
    </UModal>
  </div>
</template>
