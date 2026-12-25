<script setup lang="ts">
/**
 * Phone tab bar. A short ink bar on the top hairline slides to the active tab;
 * icon and label colours fade; a tab scales to 0.96 while pressed. `path` is
 * the destination as soon as a navigation starts, so the tab answers the tap
 * before the next page has loaded.
 */
const props = defineProps<{ path: string }>()

const active = computed(() => MEMBER_TABS.findIndex(tab => isNavActive(tab, props.path)))
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-default/90 pb-safe backdrop-blur-md md:hidden"
    aria-label="Main"
  >
    <div class="relative grid grid-cols-4">
      <span
        class="pointer-events-none absolute -top-px left-0 flex w-1/4 justify-center transition-[transform,opacity] duration-250 ease-standard"
        :class="active < 0 ? 'opacity-0' : 'opacity-100'"
        :style="{ transform: `translateX(${Math.max(active, 0) * 100}%)` }"
        aria-hidden="true"
      >
        <span class="h-0.5 w-8 rounded-b-full bg-inverted" />
      </span>
      <NuxtLink
        v-for="(tab, i) in MEMBER_TABS"
        :key="tab.to"
        :to="tab.to"
        class="group flex h-14 flex-col items-center justify-center text-[11px] font-medium transition-colors duration-200 focus-visible:outline-offset-[-4px]"
        :class="i === active ? 'text-highlighted' : 'text-muted hover:text-toned'"
        :aria-current="i === active ? 'page' : undefined"
      >
        <span class="flex flex-col items-center gap-1 transition-transform duration-150 ease-out group-active:scale-[0.96]">
          <UIcon
            :name="tab.icon"
            class="size-[22px]"
          />
          {{ tab.label }}
        </span>
      </NuxtLink>
    </div>
  </nav>
</template>
