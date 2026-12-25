<script setup lang="ts">
/**
 * A place's open state that keeps itself current: owns the minute clock, so
 * the tick re-renders this line only, not the row or the list around it.
 */
import type { PlaceDetailResponse } from '#shared/types/api'
import { openStatus } from './-format'

const props = withDefaults(defineProps<{
  place: PlaceDetailResponse
  /** `list`: "Opens 07:00"; `header`: "Closed now · opens 07:00". */
  variant?: 'list' | 'header'
}>(), { variant: 'list' })

const now = useNow(60_000)
const status = useStableComputed(() => openStatus(props.place, now.value, props.variant))
</script>

<template>
  <FindOpenStatus :status="status" />
</template>
