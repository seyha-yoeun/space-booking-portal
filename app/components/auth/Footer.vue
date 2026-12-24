<script setup lang="ts">
/** The line under a signed-out form: a hairline, then the way to the other screen ("New here? Create an account"). */
</script>

<template>
  <p class="mt-10 border-t border-default pt-6 text-sm text-toned [&_a]:font-medium [&_a]:text-highlighted [&_a]:underline-offset-4 [&_a:hover]:underline">
    <slot />
  </p>
</template>
