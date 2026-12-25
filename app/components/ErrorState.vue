<script setup lang="ts">
/** A load failed: say what, show the server's message, offer a retry. */
withDefaults(defineProps<{
  title?: string
  message?: string | null
  compact?: boolean
  retrying?: boolean
}>(), { title: 'Couldn’t load this', message: null, compact: false, retrying: false })

defineEmits<{ retry: [] }>()
</script>

<template>
  <div
    role="alert"
    class="flex flex-col items-center text-center"
    :class="compact ? 'gap-1 px-4 py-10' : 'gap-1.5 px-6 py-16'"
  >
    <span
      class="mb-2.5 grid place-items-center rounded-full border border-error/30 text-error"
      :class="compact ? 'size-9' : 'size-11'"
      aria-hidden="true"
    >
      <UIcon
        name="i-lucide-circle-alert"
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
      v-if="message"
      class="max-w-sm text-muted"
      :class="compact ? 'text-xs' : 'text-[0.8125rem] leading-5'"
    >
      {{ message }}
    </p>
    <UButton
      class="mt-4"
      color="neutral"
      variant="outline"
      :size="compact ? 'sm' : 'lg'"
      icon="i-lucide-rotate-ccw"
      :loading="retrying"
      @click="$emit('retry')"
    >
      Try again
    </UButton>
  </div>
</template>
