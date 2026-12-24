<script setup lang="ts">
/**
 * The 6-digit code from an email (verify email, reset password, email change).
 * Digits only, one-time-code autofill and paste, mono cells like seat labels.
 * Emits `complete` once all six digits are in, so a screen can submit by itself.
 */
const model = defineModel<string>({ default: '' })

const props = withDefaults(defineProps<{
  disabled?: boolean
  autofocus?: boolean
  /** Console size (32 px cells) instead of the member app's 48 × 52. */
  dense?: boolean
  /** Marks the cells as wrong (after the API refused the code). */
  invalid?: boolean
}>(), { disabled: false, autofocus: false, dense: false, invalid: false })

const emit = defineEmits<{ complete: [code: string] }>()

const LENGTH = 6

const digits = computed<(number | undefined)[]>({
  get: () => model.value.split('').map(Number),
  set: value => (model.value = value.filter(d => d !== undefined).join('').slice(0, LENGTH)),
})

function onComplete(value: (number | undefined)[]) {
  const code = value.filter(d => d !== undefined).join('')
  if (code.length === LENGTH) emit('complete', code)
}
</script>

<template>
  <UPinInput
    v-model="digits"
    type="number"
    otp
    :length="LENGTH"
    :disabled="disabled"
    :autofocus="autofocus"
    :highlight="invalid"
    :color="invalid ? 'error' : 'primary'"
    :ui="{
      root: props.dense ? 'gap-1.5' : 'gap-2',
      base: props.dense
        ? 'size-8 font-mono text-sm font-medium'
        : 'h-[52px] w-11 font-mono text-xl font-medium tracking-[-0.02em] sm:w-12',
    }"
    @complete="onComplete"
  />
</template>
