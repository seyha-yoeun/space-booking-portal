<script setup lang="ts">
/**
 * ⌘K palette for the console: jump to any section, or search accounts by
 * name/email (GET /admin/users?q=…, shown on the Users page).
 */
import type { CommandPaletteGroup, CommandPaletteItem } from '@nuxt/ui'

const open = defineModel<boolean>('open', { default: false })
const term = ref('')
const session = useSession()

const groups = computed<CommandPaletteGroup<CommandPaletteItem>[]>(() => {
  const q = term.value.trim()
  const out: CommandPaletteGroup<CommandPaletteItem>[] = []
  if (q) {
    out.push({
      id: 'search',
      label: 'Search',
      ignoreFilter: true,
      items: [{ label: `Find people matching “${q}”`, icon: 'i-lucide-user-search', onSelect: () => go(`/admin/users?q=${encodeURIComponent(q)}`) }],
    })
  }
  out.push({
    id: 'go',
    label: 'Go to',
    items: CONSOLE_NAV.flatMap(g => g.items)
      .filter(i => !i.superOnly || session.isSuperAdmin.value)
      .map(i => ({ label: i.label, icon: i.icon, onSelect: () => go(i.to) })),
  })
  return out
})

function go(to: string) {
  open.value = false
  term.value = ''
  navigateTo(to)
}

defineShortcuts({ meta_k: () => (open.value = !open.value) })
</script>

<template>
  <UModal
    v-model:open="open"
    :ui="{ content: 'sm:max-w-lg' }"
    title="Search the console"
    description="Jump to a section or find a person"
  >
    <template #content>
      <UCommandPalette
        v-model:search-term="term"
        :groups="groups"
        placeholder="Search or jump to…"
        class="h-80"
        :close="true"
        @update:open="(v: boolean) => (open = v)"
      />
    </template>
  </UModal>
</template>
