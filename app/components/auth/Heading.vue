<script setup lang="ts">
/**
 * Top of a signed-out screen: an optional caption or result mark, the display
 * title and one short line. The auth layout supplies the narrow column.
 *
 *   <AuthHeading title="Sign in" description="Book a seat and check in with your phone." />
 *   <AuthHeading icon="i-lucide-mail-check" title="Email verified">You can sign in now.</AuthHeading>
 */
defineProps<{
  title: string
  description?: string
  /** Small line above the title ("Step 2 of 2"). */
  caption?: string
  /** A result mark above the title (success screens). */
  icon?: string
}>()
</script>

<template>
  <header>
    <span
      v-if="icon"
      class="mb-6 grid size-11 place-items-center rounded-full border border-accented text-highlighted"
      aria-hidden="true"
    >
      <UIcon
        :name="icon"
        class="size-5"
      />
    </span>
    <p
      v-if="caption"
      class="mb-2.5 text-caption text-muted"
    >
      {{ caption }}
    </p>
    <h1 class="text-display-sm text-highlighted md:text-display">
      {{ title }}
    </h1>
    <p
      v-if="description || $slots.default"
      class="mt-3 text-body text-toned"
    >
      <slot>{{ description }}</slot>
    </p>
  </header>
</template>
