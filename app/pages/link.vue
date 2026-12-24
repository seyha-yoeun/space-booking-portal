<script setup lang="ts">
import type { LibraryLinkResponse } from '#shared/types/api'
import { api } from '~/api'

/**
 * Finishes a library card link started in the library's system, which sends
 * the member here with a one-time code. Linking waits for an explicit click,
 * so a link from someone else can't attach their card to this account unnoticed.
 */
definePageMeta({ access: 'member' })
useHead({ title: 'Link your library card' })

const route = useRoute()
const session = useSession()
const code = computed(() => (typeof route.query.code === 'string' ? route.query.code.trim() : ''))

type Outcome
  = | { kind: 'linked', link: LibraryLinkResponse }
    | { kind: 'invalid' | 'conflict' | 'failed', message: string }
const outcome = ref<Outcome | null>(null)
const busy = ref(false)

async function confirmLink() {
  busy.value = true
  try {
    outcome.value = { kind: 'linked', link: await api.libraryLink.confirm(code.value) }
  }
  catch (e) {
    const status = isApiError(e) ? e.statusCode : 0
    outcome.value = {
      kind: status === 400 ? 'invalid' : status === 409 ? 'conflict' : 'failed',
      message: errorMessage(e),
    }
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="max-w-[560px]">
    <PageHeader
      :crumbs="[{ label: 'Account', to: '/account' }, { label: 'Library card' }]"
      title="Link your library card"
    />

    <section class="mt-9 border-t border-default pt-6">
      <template v-if="!code">
        <SectionHeading title="This link has no code" />
        <p class="mt-2 text-body text-toned">
          Open the link from your library account again, or copy the whole address from the email it sent you.
        </p>
        <UButton
          to="/account#library"
          color="neutral"
          variant="outline"
          size="lg"
          class="mt-6"
        >
          Go to your account
        </UButton>
      </template>

      <template v-else-if="outcome?.kind === 'linked'">
        <p class="flex items-center gap-2.5 text-title text-highlighted">
          <UIcon
            name="i-lucide-circle-check"
            class="size-5 text-success"
          />
          Library card linked
        </p>
        <PropertyList class="mt-5 text-body">
          <PropertyRow label="Member">
            <span class="font-mono text-highlighted">{{ outcome.link.memberId }}</span>
          </PropertyRow>
          <PropertyRow label="Account">
            <span class="break-all">{{ session.user.value?.email }}</span>
          </PropertyRow>
        </PropertyList>
        <p class="mt-4 text-body text-toned">
          Library places can now check your card standing when you book.
        </p>
        <div class="mt-6 flex flex-wrap gap-2">
          <UButton
            to="/"
            size="lg"
            trailing-icon="i-lucide-arrow-right"
          >
            Find a seat
          </UButton>
          <UButton
            to="/account#library"
            color="neutral"
            variant="outline"
            size="lg"
          >
            See it in your account
          </UButton>
        </div>
      </template>

      <template v-else-if="outcome && outcome.kind !== 'failed'">
        <SectionHeading :title="outcome.kind === 'invalid' ? 'This link no longer works' : 'A card is already linked'" />
        <p class="mt-2 text-body text-toned">
          {{ outcome.message.replace(/\.$/, '') }}.
          {{ outcome.kind === 'invalid'
            ? 'Links work once and expire after a while. Ask your library account for a new one.'
            : 'Unlink the current card in your account first, then open the library’s link again.' }}
        </p>
        <UButton
          to="/account#library"
          color="neutral"
          variant="outline"
          size="lg"
          class="mt-6"
        >
          {{ outcome.kind === 'invalid' ? 'Go to your account' : 'Manage your library card' }}
        </UButton>
      </template>

      <template v-else>
        <SectionHeading title="Connect your library account" />
        <p class="mt-2 text-body text-toned">
          Your library sent you here to link its member card to this Space Booking account. Library places use it to check you’re in good standing.
        </p>
        <PropertyList class="mt-5 text-body">
          <PropertyRow label="Account">
            <span class="text-highlighted">{{ session.user.value?.name }}</span>
          </PropertyRow>
          <PropertyRow label="Email">
            <span class="break-all">{{ session.user.value?.email }}</span>
          </PropertyRow>
        </PropertyList>
        <InlineAlert
          v-if="outcome?.kind === 'failed'"
          class="mt-5"
          tone="overdue"
          icon="i-lucide-circle-alert"
          :title="outcome.message"
        />
        <div class="mt-6 flex flex-wrap gap-2">
          <UButton
            size="lg"
            trailing-icon="i-lucide-arrow-right"
            :loading="busy"
            @click="confirmLink"
          >
            {{ outcome?.kind === 'failed' ? 'Try again' : 'Link my library card' }}
          </UButton>
          <UButton
            to="/account"
            color="neutral"
            variant="ghost"
            size="lg"
          >
            Not now
          </UButton>
        </div>
        <p class="mt-4 text-[0.8125rem] text-muted">
          Didn’t ask for this? Choose “Not now”: nothing is linked until you confirm.
        </p>
      </template>
    </section>
  </div>
</template>
