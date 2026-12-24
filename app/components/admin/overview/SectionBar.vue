<script setup lang="ts">
/** A section heading on the overview: title, quiet count, a link on the right ("View all"). */
defineProps<{
  id: string
  title: string
  count?: number | null
  link?: { to: string, label: string }
}>()
</script>

<template>
  <div class="flex h-10 items-center gap-2 border-b border-default px-4">
    <h2
      :id="id"
      class="font-semibold text-highlighted"
    >
      {{ title }}
    </h2>
    <span
      v-if="count !== undefined && count !== null"
      class="num text-muted"
    >{{ count.toLocaleString('en-GB') }}</span>
    <NuxtLink
      v-if="link"
      :to="link.to"
      class="ml-auto inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-toned transition-colors hover:text-default focus-visible:outline-1 focus-visible:outline-inverted"
    >
      {{ link.label }}
      <UIcon
        name="i-lucide-arrow-right"
        class="size-3.5"
      />
    </NuxtLink>
  </div>
</template>
