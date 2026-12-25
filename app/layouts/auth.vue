<script setup lang="ts">
/**
 * Signed-out screens (sign in, register, verify, forgot and reset password).
 * From lg: the form column on the left (≤ 400 px, on the page colour) and the
 * signage panel on the right (the reading-room plan, one display line, three
 * facts). Below lg: the plan as a quiet band behind the header, then the form.
 */
const colorMode = useColorMode()

useHead({
  meta: [{ key: 'theme-color', name: 'theme-color', content: computed(() => (colorMode.value === 'dark' ? '#0B0B0C' : '#FFFFFF')) }],
})
</script>

<template>
  <div class="min-h-dvh bg-default text-default lg:grid lg:grid-cols-[minmax(480px,1fr)_minmax(0,1.25fr)]">
    <div class="flex min-h-dvh flex-col">
      <div class="relative flex-none lg:static">
        <div
          class="absolute inset-0 overflow-hidden border-b border-default bg-muted lg:hidden"
          aria-hidden="true"
        >
          <AuthFloorPlan
            crop
            class="absolute inset-x-0 top-10 h-[calc(100%-2.5rem)] w-full opacity-60"
          />
        </div>
        <header class="relative flex h-14 items-center px-5 md:px-10">
          <NuxtLink
            to="/login"
            aria-label="Space Booking, sign in"
            class="rounded-md"
          >
            <BrandMark />
          </NuxtLink>
        </header>
        <div
          class="h-28 sm:h-32 lg:hidden"
          aria-hidden="true"
        />
      </div>

      <main
        id="main"
        class="mx-auto w-full max-w-[400px] flex-1 px-5 pt-8 pb-16 md:pt-12 lg:flex lg:flex-col lg:justify-center lg:py-16"
      >
        <slot />
      </main>

      <footer class="px-5 pb-6 text-center text-xs text-muted md:px-10 lg:text-left">
        Seats at libraries, cafés and study spaces.
      </footer>
    </div>

    <aside
      class="sticky top-0 hidden h-dvh border-l border-default bg-muted lg:block"
      aria-label="About Space Booking"
    >
      <AuthSignage />
    </aside>
  </div>
</template>
