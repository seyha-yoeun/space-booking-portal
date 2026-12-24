<script setup lang="ts">
/**
 * Edit an account's name and photo link (PATCH /admin/users/:id). Only the
 * fields that changed are sent; an empty photo link removes the photo.
 */
import type { FormSubmitEvent } from '@nuxt/ui'
import type { AdminUpdateUserDto, UserResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

const props = defineProps<{ user: Pick<UserResponse, 'id' | 'name' | 'avatarUrl'> }>()
const emit = defineEmits<{ saved: [user: UserResponse] }>()
const open = defineModel<boolean>('open', { default: false })

const schema = z.object({
  name: nameSchema,
  avatarUrl: z.union([z.literal(''), avatarUrlSchema]),
})
type Form = z.output<typeof schema>

const URL_HINT = 'https://example.com/photo.jpg'
const state = reactive({ name: '', avatarUrl: '' })
watch(open, (v) => {
  if (!v) return
  state.name = props.user.name
  state.avatarUrl = props.user.avatarUrl ?? ''
}, { immediate: true })

// Preview only what the API would accept, so a half-typed link isn't fetched.
const previewSrc = computed(() => (avatarUrlSchema.safeParse(state.avatarUrl).success ? state.avatarUrl.trim() : null))

const { busy, run } = useAction()

async function submit(e: FormSubmitEvent<Form>) {
  const dto: AdminUpdateUserDto = {}
  if (e.data.name !== props.user.name) dto.name = e.data.name
  const avatar = e.data.avatarUrl || null
  if (avatar !== props.user.avatarUrl) dto.avatarUrl = avatar
  if (!Object.keys(dto).length) {
    open.value = false
    return
  }
  const saved = await run(() => api.admin.users.update(props.user.id, dto), { success: 'Account updated' })
  if (saved) {
    emit('saved', saved)
    open.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Edit account"
    :description="`Change how ${user.name} appears in the app.`"
    :ui="{ content: 'sm:max-w-md' }"
  >
    <template #body>
      <UForm
        id="edit-account"
        :schema="schema"
        :state="state"
        class="flex flex-col gap-4"
        @submit="submit"
      >
        <div class="flex items-center gap-3">
          <UserAvatar
            :name="state.name || user.name"
            :src="previewSrc"
            size="lg"
          />
          <p class="text-xs text-muted">
            Preview
          </p>
        </div>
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
          label="Photo link"
          name="avatarUrl"
          hint="Optional"
          help="An https:// image link. Leave it empty to show initials."
        >
          <UInput
            v-model="state.avatarUrl"
            size="md"
            class="w-full"
            :placeholder="URL_HINT"
            inputmode="url"
            autocomplete="off"
            :maxlength="500"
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
        form="edit-account"
        :loading="busy"
      >
        Save changes
      </UButton>
    </template>
  </UModal>
</template>
