<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <div class="grid min-h-8 grid-cols-[var(--sb-prop-label,112px)_minmax(0,1fr)] items-center gap-x-3 py-1">
    <dt class="text-muted">
      {{ label }}
    </dt>
    <dd class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-default">
      <slot />
    </dd>
  </div>
</template>
