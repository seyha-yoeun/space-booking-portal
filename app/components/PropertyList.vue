<script setup lang="ts">
/**
 * Label / value rows without boxes (the staff detail panel's "Member · Time ·
 * Checked in" list; also member booking details).
 *
 *   <PropertyList>
 *     <PropertyRow label="Time"><span class="font-mono">16:15–18:15</span></PropertyRow>
 *   </PropertyList>
 */
withDefaults(defineProps<{ labelWidth?: string }>(), { labelWidth: '112px' })
</script>

<template>
  <dl
    class="grid gap-y-0.5"
    :style="{ '--sb-prop-label': labelWidth }"
  >
    <slot />
  </dl>
</template>
