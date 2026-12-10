<script setup lang="ts">
/**
 * Signed-out screens (sign in, register, verify, reset). Light, one narrow
 * column, no card: a display title, a short line, the form, then links.
 */
</script>

<template>
  <div class="flex min-h-dvh flex-col bg-default text-default">
    <header class="flex h-14 flex-none items-center px-5 md:px-10">
      <NuxtLink
        to="/login"
        aria-label="Space Booking"
      >
        <BrandMark />
      </NuxtLink>
    </header>
    <main
      id="main"
      class="mx-auto w-full max-w-[400px] flex-1 px-5 pt-[6vh] pb-16 md:pt-[10vh]"
    >
      <slot />
    </main>
    <footer class="px-5 pb-6 text-center text-xs text-muted md:px-10">
      Seats at libraries, cafés and study spaces.
    </footer>
  </div>
</template>
