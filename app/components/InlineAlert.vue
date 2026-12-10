<script setup lang="ts">
/**
 * A state that needs attention, tinted with its tone (the staff panel's
 * "Checkout overdue since 18:30" block; member notices such as "Check out now").
 */
const props = withDefaults(defineProps<{
  tone?: StateTone
  title: string
  icon?: string
}>(), { tone: 'overdue', icon: undefined })

const box: Record<StateTone, string> = {
  reserved: 'border-info/30 bg-info/[0.06]',
  active: 'border-success/30 bg-success/[0.06]',
  overdue: 'border-error/30 bg-error/[0.07]',
  missed: 'border-warning/30 bg-warning/[0.07]',
  ended: 'border-accented bg-muted',
}

const defaultIcon: Record<StateTone, string> = {
  reserved: 'i-lucide-info',
  active: 'i-lucide-circle-check',
  overdue: 'i-lucide-alarm-clock',
  missed: 'i-lucide-hourglass',
  ended: 'i-lucide-info',
}
</script>

<template>
  <div
    class="rounded-lg border px-3.5 py-3"
    :class="box[props.tone]"
    role="status"
  >
    <p
      class="flex items-center gap-2 text-[0.8125rem] font-semibold"
      :class="TONE[props.tone].text"
    >
      <UIcon
        :name="icon ?? defaultIcon[props.tone]"
        class="size-4 flex-none"
      />
      {{ title }}
    </p>
    <div
      v-if="$slots.default"
      class="mt-1 text-[0.8125rem] leading-[19px] text-toned"
    >
      <slot />
    </div>
    <div
      v-if="$slots.actions"
      class="mt-3 flex flex-wrap gap-2"
    >
      <slot name="actions" />
    </div>
  </div>
</template>
