<script setup lang="ts" generic="T extends { id: string, icon: string, at: string }">
/**
 * A vertical activity trail: icon, a sentence (slot), and a mono timestamp.
 * Times are shown in `timezone` (the place's zone) when given, else the viewer's.
 *
 *   <ActivityTimeline :items="events" timezone="Asia/Phnom_Penh">
 *     <template #default="{ item }"><b>Visal Chhun</b> checked in with QR</template>
 *   </ActivityTimeline>
 */
const props = defineProps<{
  items: T[]
  timezone?: string
}>()

const now = useNow(60_000)
const viewerTz = Intl.DateTimeFormat().resolvedOptions().timeZone

function when(at: string) {
  const tz = props.timezone ?? viewerTz
  return `${fmtDay(at, tz, now.value)} ${fmtTime(at, tz)}`
}
</script>

<template>
  <ol class="text-[0.8125rem] leading-[18px]">
    <li
      v-for="(item, i) in items"
      :key="item.id"
      class="relative pb-3.5 pl-[26px] text-toned [&_b]:font-medium [&_b]:text-highlighted"
    >
      <span
        v-if="i < items.length - 1"
        class="absolute top-[19px] -bottom-0.5 left-[7px] w-px bg-accented"
        aria-hidden="true"
      />
      <UIcon
        :name="item.icon"
        class="absolute top-px left-0 size-[15px] text-muted"
      />
      <p><slot :item="item" /></p>
      <time
        :datetime="item.at"
        class="mt-0.5 block font-mono text-[11.5px] text-muted"
      >{{ when(item.at) }}</time>
    </li>
  </ol>
</template>
