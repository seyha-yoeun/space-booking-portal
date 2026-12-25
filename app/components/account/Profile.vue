<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import type { MyProfileResponse } from '#shared/types/api'
import { z } from 'zod'
import { api } from '~/api'

/** Name and avatar (PATCH /users/me). The email is shown here but changed in the Email section. */
const props = withDefaults(defineProps<{ profile: MyProfileResponse, dense?: boolean }>(), { dense: false })
const emit = defineEmits<{ updated: [profile: MyProfileResponse] }>()

/** UpdateMyProfileDto; an empty avatar field means "remove it" (null). */
const schema = z.object({
  name: nameSchema,
  avatarUrl: z.union([z.literal(''), avatarUrlSchema]),
})
type ProfileForm = z.infer<typeof schema>

const fields = reactive<ProfileForm>({ name: '', avatarUrl: '' })
function reset() {
  fields.name = props.profile.name
  fields.avatarUrl = props.profile.avatarUrl ?? ''
}
// A fresh profile (after saving, or a quiet refresh when the tab comes back)
// fills the fields, unless the member has edits in progress.
watch(() => props.profile, (_, before) => {
  const untouched = !before || (fields.name.trim() === before.name && fields.avatarUrl.trim() === (before.avatarUrl ?? ''))
  if (untouched) reset()
}, { immediate: true })

const dirty = computed(() => fields.name.trim() !== props.profile.name || fields.avatarUrl.trim() !== (props.profile.avatarUrl ?? ''))
const preview = computed(() => (/^https:\/\/\S+$/.test(fields.avatarUrl.trim()) ? fields.avatarUrl.trim() : null))
const size = computed(() => (props.dense ? 'md' : 'lg'))

const { busy, run } = useAction()
const session = useSession()

async function onSubmit(event: FormSubmitEvent<ProfileForm>) {
  const updated = await run(
    () => api.me.update({ name: event.data.name, avatarUrl: event.data.avatarUrl || null }),
    { success: 'Profile saved', error: 'Couldn’t save your profile' },
  )
  if (!updated) return
  const user = session.user.value
  if (user) session.setUser({ ...user, name: updated.name })
  emit('updated', updated)
}
</script>

<template>
  <UForm
    :schema="schema"
    :state="fields"
    :validate-on="['input']"
    class="flex max-w-[480px] flex-col"
    :class="dense ? 'gap-4' : 'gap-5'"
    @submit="onSubmit"
  >
    <UFormField
      label="Name"
      name="name"
      :help="profile.role === 'USER' ? 'Shown on your bookings and to the staff at the desk.' : 'Shown to other staff and on the changes you make.'"
    >
      <UInput
        v-model="fields.name"
        :size="size"
        autocomplete="name"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Photo"
      name="avatarUrl"
      help="An https link to a square image. Leave it empty to show your initials."
    >
      <div class="flex items-center gap-3">
        <UserAvatar
          :name="fields.name || profile.name"
          :src="preview"
          :size="dense ? 'md' : 'lg'"
        />
        <UInput
          v-model="fields.avatarUrl"
          type="url"
          :size="size"
          autocapitalize="off"
          spellcheck="false"
          class="min-w-0 flex-1"
        />
        <UButton
          v-if="fields.avatarUrl"
          color="neutral"
          variant="ghost"
          :size="size"
          @click="fields.avatarUrl = ''"
        >
          Remove
        </UButton>
      </div>
    </UFormField>

    <div>
      <p class="text-[0.8125rem] font-medium text-highlighted">
        Email
      </p>
      <p
        class="mt-1 flex flex-wrap items-baseline gap-x-2"
        :class="dense ? '' : 'text-body'"
      >
        <span class="break-words text-default">{{ profile.email }}</span>
        <a
          href="#email"
          class="text-[0.8125rem] text-muted underline-offset-4 hover:text-default hover:underline"
        >Change it under Email</a>
      </p>
    </div>

    <div class="flex items-center gap-2">
      <UButton
        type="submit"
        :size="size"
        :loading="busy"
        :disabled="!dirty"
      >
        Save changes
      </UButton>
      <UButton
        v-if="dirty"
        color="neutral"
        variant="ghost"
        :size="size"
        :disabled="busy"
        @click="reset"
      >
        Discard
      </UButton>
    </div>
  </UForm>
</template>
