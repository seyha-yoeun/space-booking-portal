<script setup lang="ts">
/**
 * Member page head: breadcrumb (desktop) or a back link (phone), display title,
 * a meta line and an optional right-aligned aside (e.g. "Your library card is linked").
 *
 *   <PageHeader :crumbs="[{ label: 'Places', to: '/' }]" title="Daun Penh Central Library">
 *     <template #meta>…</template>
 *     <template #aside>…</template>
 *     <template #actions>…</template>   (phone top-right, e.g. an info button)
 *   </PageHeader>
 */
export interface Crumb { label: string, to?: string }

const props = defineProps<{
  title?: string
  crumbs?: Crumb[]
}>()

const back = computed(() => [...(props.crumbs ?? [])].reverse().find(c => c.to))
</script>

<template>
  <header>
    <div
      v-if="back || $slots.actions"
      class="-mx-1 flex h-11 items-center md:hidden"
    >
      <NuxtLink
        v-if="back"
        :to="back.to"
        class="inline-flex items-center gap-0.5 rounded-md px-1 py-1 text-[0.9375rem] text-toned hover:text-default"
      >
        <UIcon
          name="i-lucide-chevron-left"
          class="size-5"
        />
        {{ back.label }}
      </NuxtLink>
      <div class="ml-auto flex items-center gap-1 text-toned">
        <slot name="actions" />
      </div>
    </div>

    <nav
      v-if="crumbs?.length"
      aria-label="Breadcrumb"
      class="hidden items-center gap-2 text-[0.8125rem] text-muted md:flex"
    >
      <template
        v-for="(c, i) in crumbs"
        :key="i"
      >
        <span
          v-if="i > 0"
          aria-hidden="true"
        >/</span>
        <NuxtLink
          v-if="c.to"
          :to="c.to"
          class="hover:text-default"
        >{{ c.label }}</NuxtLink>
        <span
          v-else
          class="text-toned"
          aria-current="page"
        >{{ c.label }}</span>
      </template>
    </nav>

    <div class="flex items-end justify-between gap-8 md:mt-3.5">
      <div class="min-w-0">
        <h1 class="text-display-sm text-highlighted md:text-display">
          <slot name="title">
            {{ title }}
          </slot>
        </h1>
        <div
          v-if="$slots.meta"
          class="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-toned md:mt-3"
        >
          <slot name="meta" />
        </div>
      </div>
      <div
        v-if="$slots.aside"
        class="hidden flex-none text-right text-[0.8125rem] leading-5 text-muted md:block"
      >
        <slot name="aside" />
      </div>
    </div>
  </header>
</template>
