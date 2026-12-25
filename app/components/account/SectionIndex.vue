<script setup lang="ts">
/**
 * The quiet list of sections on the left of the account page (desktop only).
 * Marks the section being read with the ink rail and scrolls to a section on
 * click, also inside the console's own scroll container.
 */
export interface AccountIndexItem { id: string, label: string }

const props = withDefaults(defineProps<{ items: AccountIndexItem[], dense?: boolean }>(), { dense: false })

const router = useRouter()
const active = ref<string | null>(null)

/** The section whose top has passed a line a quarter down the viewport; the last one at the very bottom. */
function update() {
  const line = window.innerHeight * 0.25
  let current = props.items[0]?.id ?? null
  for (const item of props.items) {
    const el = document.getElementById(item.id)
    if (el && el.getBoundingClientRect().top <= line) current = item.id
  }
  const last = props.items.at(-1)
  const lastEl = last ? document.getElementById(last.id) : null
  if (last && lastEl && lastEl.getBoundingClientRect().bottom <= window.innerHeight + 1) current = last.id
  active.value = current
}

function go(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  active.value = id
  void router.replace({ hash: `#${id}` })
}

// Capture: the console scrolls an inner container, the member app scrolls the window.
onMounted(() => {
  document.addEventListener('scroll', update, { capture: true, passive: true })
  window.addEventListener('resize', update, { passive: true })
  void nextTick(update)
})
watch(() => props.items.map(i => i.id).join(), () => nextTick(update))
onBeforeUnmount(() => {
  document.removeEventListener('scroll', update, { capture: true })
  window.removeEventListener('resize', update)
})
</script>

<template>
  <nav
    aria-label="Account sections"
    class="sticky"
    :class="dense ? 'top-6' : 'top-[calc(var(--ui-header-height)+2rem)]'"
  >
    <ul class="flex flex-col border-l border-default">
      <li
        v-for="item in items"
        :key="item.id"
      >
        <a
          :href="`#${item.id}`"
          class="-ml-px block border-l py-1.5 pl-4 transition-colors"
          :class="[
            dense ? 'text-[0.8125rem]' : 'text-sm',
            active === item.id ? 'border-inverted font-medium text-highlighted' : 'border-transparent text-muted hover:text-default',
          ]"
          :aria-current="active === item.id ? 'location' : undefined"
          @click.prevent="go(item.id)"
        >{{ item.label }}</a>
      </li>
    </ul>
  </nav>
</template>
