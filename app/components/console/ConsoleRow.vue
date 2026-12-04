<script setup lang="ts">
/**
 * One 38 px console row. Columns come from `cols` (a grid-template-columns
 * value) so every row in a list lines up; pass a narrower template below md.
 * Selected rows get the inset ink bar. Rows are keyboard-operable.
 *
 *   <ConsoleRow :cols="'22px 46px 222px 156px 104px 1fr 44px'" :selected="id === sel" @select="open(id)">…cells…</ConsoleRow>
 */
const props = withDefaults(defineProps<{
  cols: string
  selected?: boolean
  /** Navigate instead of emitting `select`. */
  to?: string
}>(), { selected: false, to: undefined })

const emit = defineEmits<{ select: [] }>()

function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emit('select')
  }
}
</script>

<template>
  <NuxtLink
    v-if="props.to"
    :to="props.to"
    class="grid min-h-[38px] items-center gap-x-2 border-b border-default px-4 whitespace-nowrap text-toned transition-colors outline-none hover:bg-elevated focus-visible:bg-elevated focus-visible:shadow-[inset_2px_0_0_var(--ui-border-inverted)]"
    :class="selected ? 'bg-accented shadow-[inset_2px_0_0_var(--ui-border-inverted)] hover:bg-accented' : ''"
    :style="{ gridTemplateColumns: cols }"
    :aria-current="selected ? 'true' : undefined"
  >
    <slot />
  </NuxtLink>
  <div
    v-else
    role="button"
    tabindex="0"
    class="grid min-h-[38px] cursor-pointer items-center gap-x-2 border-b border-default px-4 whitespace-nowrap text-toned transition-colors outline-none hover:bg-elevated focus-visible:bg-elevated focus-visible:shadow-[inset_2px_0_0_var(--ui-border-inverted)]"
    :class="selected ? 'bg-accented shadow-[inset_2px_0_0_var(--ui-border-inverted)] hover:bg-accented' : ''"
    :style="{ gridTemplateColumns: cols }"
    :aria-pressed="selected"
    @click="emit('select')"
    @keydown="onKey"
  >
    <slot />
  </div>
</template>
