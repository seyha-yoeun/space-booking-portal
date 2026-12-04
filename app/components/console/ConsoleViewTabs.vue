<script setup lang="ts" generic="V extends string">
/**
 * Saved views in the console header: "Today · Needs attention 4 · Upcoming · All".
 * A count marked `alert` is red (something needs doing); otherwise muted.
 */
export interface ConsoleView<T extends string = string> { value: T, label: string, count?: number | null, alert?: boolean }

defineProps<{ items: ConsoleView<V>[] }>()
const model = defineModel<V>({ required: true })
</script>

<template>
  <nav
    class="flex items-center gap-0.5"
    aria-label="Views"
  >
    <button
      v-for="item in items"
      :key="item.value"
      type="button"
      class="inline-flex h-[26px] items-center gap-1.5 rounded-md px-[9px] whitespace-nowrap transition-colors"
      :class="model === item.value ? 'bg-accented text-highlighted' : 'text-toned hover:bg-elevated hover:text-default'"
      :aria-current="model === item.value ? 'page' : undefined"
      @click="model = item.value"
    >
      {{ item.label }}
      <b
        v-if="item.count"
        class="num font-medium"
        :class="item.alert ? 'text-error' : 'text-muted'"
      >{{ item.count }}</b>
    </button>
  </nav>
</template>
