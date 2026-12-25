<script setup lang="ts">
/**
 * Nothing to show, said plainly. Quiet icon in a hairline ring, one sentence,
 * optional next step.
 * `compact` for console lists and side panels.
 */
withDefaults(defineProps<{
  title: string
  description?: string
  icon?: string
  compact?: boolean
}>(), { description: undefined, icon: undefined, compact: false })
</script>

<template>
  <div
    class="flex flex-col items-center text-center"
    :class="compact ? 'gap-1 px-4 py-10' : 'gap-1.5 px-6 py-16'"
  >
    <span
      v-if="icon"
      class="mb-2.5 grid place-items-center rounded-full border border-accented text-muted"
      :class="compact ? 'size-9' : 'size-11'"
      aria-hidden="true"
    >
      <UIcon
        :name="icon"
        :class="compact ? 'size-4' : 'size-5'"
      />
    </span>
    <p
      class="font-semibold text-highlighted"
      :class="compact ? 'text-[0.8125rem]' : 'text-[0.9375rem]'"
    >
      {{ title }}
    </p>
    <p
      v-if="description"
      class="max-w-sm text-muted"
      :class="compact ? 'text-xs' : 'text-[0.8125rem] leading-5'"
    >
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      class="mt-4 flex flex-wrap justify-center gap-2"
    >
      <slot />
    </div>
  </div>
</template>
