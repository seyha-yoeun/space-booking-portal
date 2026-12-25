<script setup lang="ts">
/**
 * The signed-out backdrop: a reading room drawn as a plan in hairlines. Walls
 * with a door, a window band with carrels, two long reading tables, group
 * tables and the front desk. A few seats are taken (ink), two carry a state
 * dot, and every few seconds one free seat becomes "yours" and frees again
 * (200 ms fade; still with reduced motion). Colours come from the theme tokens,
 * so it works in light and dark. Decorative: hidden from assistive technology.
 */
const props = withDefaults(defineProps<{
  /** Fill the box from the top, cropping the rest (phone band), instead of fitting the whole plan. */
  crop?: boolean
}>(), { crop: false })

type SeatState = 'free' | 'ink' | 'booked'
interface Seat { id: string, x: number, y: number, size: number, state: SeatState, dot?: 'active' | 'reserved' }

function row(prefix: string, start: number, count: number, x: number, y: number, gap: number, size = 30): Seat[] {
  return Array.from({ length: count }, (_, i) => ({ id: `${prefix}${start + i}`, x: x + i * gap, y, size, state: 'free' as SeatState }))
}

/** Seats around a round table centred at (cx, cy): north, east, south, west. */
function round(prefix: string, start: number, cx: number, cy: number): Seat[] {
  const s = 24
  const d = 38
  return [[0, -d], [d, 0], [0, d], [-d, 0]].map(([dx, dy], i) => ({
    id: `${prefix}${start + i}`, x: cx + dx! - s / 2, y: cy + dy! - s / 2, size: s, state: 'free' as SeatState,
  }))
}

const STATES: Record<string, Partial<Seat>> = {
  W3: { state: 'ink' },
  W6: { state: 'booked' },
  Q2: { state: 'booked' },
  Q4: { state: 'ink' },
  Q7: { dot: 'active' },
  Q9: { state: 'booked' },
  Q13: { state: 'ink' },
  Q16: { state: 'booked' },
  Q18: { dot: 'reserved' },
  G2: { state: 'ink' },
  G7: { state: 'booked' },
}

const seats: Seat[] = [
  ...row('W', 1, 9, 62, 46, 54),
  ...row('Q', 1, 5, 92, 132, 48),
  ...row('Q', 6, 5, 92, 198, 48),
  ...row('Q', 11, 5, 92, 262, 48),
  ...row('Q', 16, 5, 92, 328, 48),
  ...round('G', 1, 468, 178),
  ...round('G', 5, 468, 300),
].map(seat => ({ ...seat, ...STATES[seat.id] }))

const free = seats.filter(s => s.state === 'free' && !s.dot).map(s => s.id)
const live = ref<string | null>(null)
const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')

let timer: ReturnType<typeof setInterval> | undefined
let last = -1
function tick() {
  if (live.value) {
    live.value = null
    return
  }
  let next = Math.floor(Math.random() * free.length)
  if (next === last) next = (next + 1) % free.length
  last = next
  live.value = free[next] ?? null
}
function start() {
  clearInterval(timer)
  live.value = null
  if (!reduced.value) timer = setInterval(tick, 2200)
}
onMounted(start)
watch(reduced, start)
onBeforeUnmount(() => clearInterval(timer))

const filled = (seat: Seat) => seat.state === 'ink' || live.value === seat.id
const mullions = Array.from({ length: 13 }, (_, i) => 52 + i * 40)
</script>

<template>
  <svg
    viewBox="0 0 600 420"
    :preserveAspectRatio="props.crop ? 'xMidYMin slice' : 'xMidYMid meet'"
    fill="none"
    aria-hidden="true"
    focusable="false"
    class="block"
  >
    <!-- Window band along the north wall, with mullions. -->
    <g
      class="text-dimmed"
      stroke="currentColor"
      stroke-width="1"
    >
      <path d="M40 20 H560 M40 28 H560" />
      <path
        v-for="x in mullions"
        :key="x"
        :d="`M${x} 20 V28`"
      />
    </g>

    <!-- Walls, with the door on the south wall and its swing. -->
    <g
      class="text-muted"
      stroke="currentColor"
      stroke-linecap="square"
    >
      <path
        d="M20 20 H40 M560 20 H580 V400 H392 M332 400 H20 V20"
        stroke-width="2.5"
      />
      <path
        d="M392 400 V340"
        stroke-width="1.25"
      />
      <path
        d="M332 400 A60 60 0 0 1 392 340"
        stroke-width="1"
        stroke-dasharray="3 3"
      />
      <!-- Low partition between the reading room and group tables. -->
      <path
        d="M392 96 V250"
        stroke-width="1.25"
      />
    </g>

    <!-- Furniture: reading tables, round group tables, the front desk, two columns. -->
    <g
      class="text-dimmed"
      stroke="currentColor"
      stroke-width="1"
    >
      <rect
        x="86"
        y="170"
        width="234"
        height="20"
        rx="3"
      />
      <rect
        x="86"
        y="300"
        width="234"
        height="20"
        rx="3"
      />
      <circle
        cx="468"
        cy="178"
        r="20"
      />
      <circle
        cx="468"
        cy="300"
        r="20"
      />
      <rect
        x="180"
        y="370"
        width="96"
        height="18"
        rx="3"
      />
    </g>
    <g
      class="text-dimmed"
      fill="currentColor"
    >
      <rect
        x="356"
        y="128"
        width="8"
        height="8"
      />
      <rect
        x="356"
        y="290"
        width="8"
        height="8"
      />
    </g>
    <g
      class="fill-current text-muted font-mono"
      font-size="8"
      letter-spacing="0.04em"
    >
      <text
        x="228"
        y="382"
        text-anchor="middle"
      >DESK</text>
      <text
        x="362"
        y="414"
        text-anchor="middle"
      >IN</text>
    </g>

    <!-- Seats. -->
    <g
      v-for="seat in seats"
      :key="seat.id"
    >
      <rect
        :x="seat.x + 0.5"
        :y="seat.y + 0.5"
        :width="seat.size - 1"
        :height="seat.size - 1"
        rx="5"
        :style="{ fill: seat.state === 'booked' ? 'var(--ui-bg-accented)' : 'var(--ui-bg)' }"
        :stroke="seat.state === 'booked' ? 'none' : 'var(--sb-control)'"
        stroke-width="1"
      />
      <rect
        :x="seat.x"
        :y="seat.y"
        :width="seat.size"
        :height="seat.size"
        rx="5"
        class="text-highlighted transition-opacity duration-200 ease-out"
        :class="filled(seat) ? 'opacity-100' : 'opacity-0'"
        fill="currentColor"
      />
      <text
        :x="seat.x + seat.size / 2"
        :y="seat.y + seat.size / 2 + 3"
        text-anchor="middle"
        font-size="8.5"
        font-weight="500"
        class="fill-current font-mono transition-colors duration-200 ease-out"
        :class="filled(seat) ? 'text-inverted' : seat.state === 'booked' ? 'text-dimmed' : 'text-muted'"
      >{{ seat.id }}</text>
      <circle
        v-if="seat.dot"
        :cx="seat.x + seat.size - 1"
        :cy="seat.y + 1"
        r="3.5"
        :style="{ fill: `var(--sb-state-${seat.dot})`, stroke: 'var(--ui-bg)' }"
        stroke-width="1.5"
      />
    </g>
  </svg>
</template>
