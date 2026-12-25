<script setup lang="ts">
/** Initials in a quiet grey circle (photo when the account has an https avatar). */
const props = withDefaults(defineProps<{
  name?: string | null
  src?: string | null
  size?: 'xs' | 'sm' | 'md' | 'lg'
}>(), { name: null, src: null, size: 'md' })

const failed = ref(false)
watch(() => props.src, () => (failed.value = false))

const sizeClass = computed(() => ({
  xs: 'size-5 text-[9px]',
  sm: 'size-6 text-[10px]',
  md: 'size-7 text-[11px]',
  lg: 'size-10 text-sm',
}[props.size]))
</script>

<template>
  <span
    class="inline-grid flex-none place-items-center overflow-hidden rounded-full bg-accented font-semibold text-toned ring-1 ring-default ring-inset"
    :class="sizeClass"
    :title="name ?? undefined"
  >
    <img
      v-if="src && !failed"
      :src="src"
      :alt="name ?? ''"
      class="size-full object-cover"
      referrerpolicy="no-referrer"
      @error="failed = true"
    >
    <span
      v-else
      aria-hidden="true"
    >{{ initials(name) }}</span>
  </span>
</template>
