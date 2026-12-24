<script setup lang="ts">
/**
 * Password field with a show / hide toggle. Use inside a UFormField, which
 * gives the input its id, label and error wiring.
 */
const model = defineModel<string>({ default: '' })

withDefaults(defineProps<{
  autocomplete?: 'current-password' | 'new-password'
  size?: 'md' | 'lg'
  autofocus?: boolean
  disabled?: boolean
}>(), { autocomplete: 'current-password', size: 'lg', autofocus: false, disabled: false })

const visible = ref(false)
</script>

<template>
  <UInput
    v-model="model"
    :type="visible ? 'text' : 'password'"
    :autocomplete="autocomplete"
    :autofocus="autofocus"
    :disabled="disabled"
    :size="size"
    autocapitalize="off"
    spellcheck="false"
    class="w-full"
    :ui="{ base: size === 'lg' ? 'pe-11' : 'pe-9', trailing: 'pe-0.5' }"
  >
    <template #trailing>
      <UButton
        color="neutral"
        variant="ghost"
        :size="size === 'lg' ? 'md' : 'sm'"
        square
        :icon="visible ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        :aria-label="visible ? 'Hide password' : 'Show password'"
        :aria-pressed="visible"
        :disabled="disabled"
        @click="visible = !visible"
      />
    </template>
  </UInput>
</template>
