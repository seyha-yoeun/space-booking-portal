<script setup lang="ts">
/**
 * The 32 px round mark in front of an alert or event: its icon on a light tint
 * of its state colour. `unread` adds a small ink badge (new since last look).
 */
import { TINT } from './-alerts'

withDefaults(defineProps<{ icon: string, tone?: StateTone | 'neutral' | null, unread?: boolean }>(), { tone: 'neutral', unread: false })
</script>

<template>
  <span
    class="relative flex size-8 flex-none items-center justify-center rounded-full"
    :class="TINT[tone ?? 'neutral']"
    aria-hidden="true"
  >
    <UIcon
      :name="icon"
      class="size-4"
    />
    <span
      v-if="unread"
      class="absolute -top-px -right-px size-2.5 rounded-full bg-inverted shadow-[0_0_0_2px_var(--ui-bg)]"
    />
  </span>
</template>
