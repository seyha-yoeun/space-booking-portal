<script setup lang="ts">
/**
 * One seat on the member's plan. Takes primitives only, so selecting another
 * seat or filtering leaves this tile alone unless its own state changes. Its
 * tooltip line comes from the injected seat-details store, asked for the
 * first time the seat is hovered or focused, and re-renders this seat alone.
 */
import type { SeatTileState } from '~/components/SeatTile.vue'
import { SEAT_DETAILS } from './-use-seat-details'

const props = defineProps<{
  id: string
  label: string
  state: SeatTileState
  /** "W4 · Window, power outlet" */
  hint: string
  size: 'sm' | 'md'
  locked: boolean
  /** Hidden by the feature filters: drawn faint. */
  dimmed: boolean
}>()

defineEmits<{ toggle: [id: string] }>()

const store = inject(SEAT_DETAILS, null)
const detail = computed(() => store?.describe(props.id, props.state === 'selected' ? 'free' : props.state))
</script>

<template>
  <div
    class="transition-opacity duration-150"
    :class="dimmed ? 'opacity-35' : ''"
    @pointerenter="store?.inspect(id)"
    @focusin="store?.inspect(id)"
  >
    <SeatTile
      :label="label"
      :state="state"
      :size="size"
      :features="null"
      :hint="hint"
      :detail="detail"
      :locked="locked"
      @toggle="$emit('toggle', id)"
    />
  </div>
</template>
