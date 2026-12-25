<script setup lang="ts">
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => props.error.statusCode === 404)
const session = useSession()
const home = computed(() => (session.isStaff.value ? '/admin' : '/'))

const colorMode = useColorMode()
useHead({
  title: notFound.value ? 'Page not found' : 'Something went wrong',
  meta: [{ key: 'theme-color', name: 'theme-color', content: computed(() => (colorMode.value === 'dark' ? '#0B0B0C' : '#FFFFFF')) }],
})
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-default text-default">
    <header class="flex h-14 items-center px-5 md:px-10">
      <BrandMark />
    </header>
    <main class="mx-auto flex w-full max-w-[560px] flex-1 flex-col justify-center px-5 pb-24">
      <p class="font-mono text-sm text-muted">
        {{ error.statusCode }}
      </p>
      <h1 class="mt-2 text-display-sm text-highlighted md:text-display">
        {{ notFound ? 'This page isn’t here' : 'Something went wrong' }}
      </h1>
      <p class="mt-4 text-body text-toned">
        {{ notFound
          ? 'The link may be old, or the page may have moved.'
          : 'Please try again. If it keeps happening, the service may be down for a moment.' }}
      </p>
      <div class="mt-8 flex gap-2">
        <UButton
          size="lg"
          trailing-icon="i-lucide-arrow-right"
          @click="clearError({ redirect: home })"
        >
          Go to start
        </UButton>
        <UButton
          v-if="!notFound"
          size="lg"
          color="neutral"
          variant="outline"
          @click="clearError()"
        >
          Try again
        </UButton>
      </div>
    </main>
  </div>
</template>
