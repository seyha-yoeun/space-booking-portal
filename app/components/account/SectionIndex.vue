<script setup lang="ts">
/**
 * The quiet list of sections on the left of the account page (desktop only).
 * Marks the section in view with the ink rail and scrolls to a section on
 * click, also inside the console's own scroll container.
 */
export interface AccountIndexItem { id: string, label: string }

const props = withDefaults(defineProps<{ items: AccountIndexItem[], dense?: boolean }>(), { dense: false })

const router = useRouter()
const active = ref<string | null>(null)
let observer: IntersectionObserver | null = null

function observe() {
  observer?.disconnect()
  const visible = new Map<string, number>()
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) visible.set(e.target.id, e.boundingClientRect.top)
      else visible.delete(e.target.id)
    }
    const first = props.items.find(i => visible.has(i.id))
    if (first) active.value = first.id
  }, { rootMargin: '0px 0px -65% 0px' })
  for (const item of props.items) {
    const el = document.getElementById(item.id)
    if (el) observer.observe(el)
  }
}

function go(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  active.value = id
  void router.replace({ hash: `#${id}` })
}

onMounted(() => nextTick(observe))
watch(() => props.items.map(i => i.id).join(), () => nextTick(observe))
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <nav
    aria-label="Account sections"
    class="sticky"
    :class="dense ? 'top-6' : 'top-8'"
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
