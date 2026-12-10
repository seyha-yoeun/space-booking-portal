/**
 * The current time as a ref that ticks every `intervalMs` (default 30 s), for
 * countdowns ("11 min left") and relative stamps. Shared per interval, so many
 * components do not start many timers. Stops when the last user unmounts.
 */
const clocks = new Map<number, { now: Ref<Date>, users: number, timer: ReturnType<typeof setInterval> | null }>()

export function useNow(intervalMs = 30_000): Readonly<Ref<Date>> {
  let clock = clocks.get(intervalMs)
  if (!clock) {
    clock = { now: ref(new Date()), users: 0, timer: null }
    clocks.set(intervalMs, clock)
  }
  const c = clock
  c.users++
  if (!c.timer) {
    c.now.value = new Date()
    c.timer = setInterval(() => (c.now.value = new Date()), intervalMs)
  }
  if (getCurrentScope()) {
    onScopeDispose(() => {
      c.users--
      if (c.users <= 0 && c.timer) {
        clearInterval(c.timer)
        c.timer = null
      }
    })
  }
  return readonly(c.now)
}
