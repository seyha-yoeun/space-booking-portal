<script setup lang="ts">
/** "21–40 of 142  ‹ ›" for paginated lists ({ items, page, limit, total }). */
const props = withDefaults(defineProps<{
  page: number
  limit: number
  total: number
  size?: 'sm' | 'lg'
}>(), { size: 'sm' })

const emit = defineEmits<{ 'update:page': [page: number] }>()

const from = computed(() => (props.total === 0 ? 0 : (props.page - 1) * props.limit + 1))
const to = computed(() => Math.min(props.page * props.limit, props.total))
const last = computed(() => Math.max(1, Math.ceil(props.total / props.limit)))
</script>

<template>
  <div
    v-if="total > limit"
    class="flex items-center justify-end gap-3 text-muted"
    :class="size === 'sm' ? 'text-xs' : 'text-[0.8125rem]'"
  >
    <span class="num">{{ from }}–{{ to }} of {{ total }}</span>
    <div class="flex gap-1">
      <UButton
        color="neutral"
        variant="ghost"
        :size="size === 'sm' ? 'sm' : 'md'"
        icon="i-lucide-chevron-left"
        square
        aria-label="Previous page"
        :disabled="page <= 1"
        @click="emit('update:page', page - 1)"
      />
      <UButton
        color="neutral"
        variant="ghost"
        :size="size === 'sm' ? 'sm' : 'md'"
        icon="i-lucide-chevron-right"
        square
        aria-label="Next page"
        :disabled="page >= last"
        @click="emit('update:page', page + 1)"
      />
    </div>
  </div>
</template>
