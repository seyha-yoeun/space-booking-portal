<script setup lang="ts">
/**
 * A collapsible group of console rows, headed by its state:
 * "⌄ ● Checkout overdue 2". Groups that need action start open; finished ones closed.
 */
import type { BookingStatus } from '#shared/types/api'

const props = withDefaults(defineProps<{
  title: string
  count?: number | null
  status?: BookingStatus
  tone?: StateTone
  mark?: StateMark
}>(), { count: null, status: undefined, tone: undefined, mark: undefined })

const open = defineModel<boolean>('open', { default: true })
const id = useId()
const hasMark = computed(() => Boolean(props.status || props.tone || props.mark))
</script>

<template>
  <section>
    <h3 class="sticky top-0 z-[1]">
      <button
        type="button"
        class="flex h-[34px] w-full items-center gap-2 border-b border-default bg-[#FAFAFA] px-4 text-left font-medium dark:bg-[#121215]"
        :class="open ? 'text-highlighted' : 'text-toned'"
        :aria-expanded="open"
        :aria-controls="id"
        @click="open = !open"
      >
        <UIcon
          name="i-lucide-chevron-down"
          class="size-3.5 text-muted transition-transform duration-150"
          :class="open ? '' : '-rotate-90'"
        />
        <StatusMark
          v-if="hasMark"
          :status="status"
          :tone="tone"
          :mark="mark"
        />
        {{ title }}
        <span
          v-if="count !== null"
          class="num font-normal text-muted"
        >{{ count }}</span>
      </button>
    </h3>
    <div
      v-show="open"
      :id="id"
    >
      <slot />
    </div>
  </section>
</template>
