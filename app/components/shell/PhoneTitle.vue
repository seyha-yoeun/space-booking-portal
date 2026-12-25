<script setup lang="ts">
/**
 * The title in the phone header: the app name at the top of a page, and the
 * page's own heading once it has scrolled under the bar (it stays on the
 * page, so this copy is hidden from assistive technology).
 */
const config = useRuntimeConfig()
const route = useRoute()
const nuxtApp = useNuxtApp()

const title = ref('')
let frame = 0

function update() {
  frame = 0
  const heading = document.querySelector<HTMLElement>('#main h1')
  const header = document.querySelector<HTMLElement>('[data-member-header]')
  const under = !!heading && heading.getBoundingClientRect().bottom < (header?.offsetHeight ?? 48)
  const next = under ? heading.textContent?.trim() ?? '' : ''
  if (next !== title.value) title.value = next
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(update)
}

onMounted(() => {
  window.addEventListener('scroll', schedule, { passive: true })
  update()
})
const offTransition = nuxtApp.hook('page:transition:finish', schedule)
onBeforeUnmount(() => {
  window.removeEventListener('scroll', schedule)
  cancelAnimationFrame(frame)
  offTransition()
})
watch(() => route.path, () => nextTick(schedule))
</script>

<template>
  <span
    class="relative grid h-6 min-w-0 flex-1 items-center overflow-hidden"
    aria-hidden="true"
  >
    <Transition
      enter-active-class="transition duration-200 ease-standard"
      enter-from-class="translate-y-1.5 opacity-0"
      leave-active-class="transition duration-150 ease-out"
      leave-to-class="-translate-y-1.5 opacity-0"
    >
      <span
        :key="title || '-'"
        class="col-start-1 row-start-1 truncate text-[0.9375rem] font-semibold tracking-[-0.01em] text-highlighted"
      >{{ title || config.public.appName }}</span>
    </Transition>
  </span>
</template>
