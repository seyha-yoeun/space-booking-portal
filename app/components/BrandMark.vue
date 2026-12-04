<script setup lang="ts">
/** The Space Booking mark: an armchair in an ink square (inverts on the dark console). */
withDefaults(defineProps<{ size?: 'sm' | 'md', withName?: boolean }>(), { size: 'md', withName: true })
const config = useRuntimeConfig()
</script>

<template>
  <span class="inline-flex items-center gap-2.5 font-semibold tracking-[-0.01em] text-highlighted">
    <span
      class="grid flex-none place-items-center bg-inverted text-inverted"
      :class="size === 'sm' ? 'size-5 rounded-[5px]' : 'size-[22px] rounded-[5px]'"
      aria-hidden="true"
    >
      <UIcon
        name="i-lucide-armchair"
        :class="size === 'sm' ? 'size-3' : 'size-[13px]'"
      />
    </span>
    <span
      v-if="withName"
      :class="size === 'sm' ? 'text-[0.8125rem]' : 'text-[0.9375rem]'"
    >{{ config.public.appName }}</span>
  </span>
</template>
