<script setup lang="ts">
/**
 * One day of rows under a heading that sticks below the app header while its
 * rows scroll past ("Coming up", "Today", "Mon 21 Dec"). Rows go in the slot as <li>.
 */
const props = defineProps<{ label: string, id: string }>()
const headingId = computed(() => `day-${props.id}`)
</script>

<template>
  <section :aria-labelledby="headingId">
    <h2
      :id="headingId"
      class="sticky top-12 z-10 -mx-2 bg-default px-2 pt-6 pb-2 text-[0.8125rem] leading-5 font-medium text-toned md:top-(--ui-header-height)"
    >
      {{ label }}
    </h2>
    <ul class="border-t border-default [&>li]:border-b [&>li]:border-default [&>li]:py-0.5 [&>li:last-child]:border-b-0">
      <slot />
    </ul>
  </section>
</template>
