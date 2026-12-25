/**
 * Loads data for a view, with the states the design asks for: skeleton while
 * `pending` with no `data`, a quiet refresh while `pending` with `data`, and
 * <ErrorState :message="error" @retry="refresh"> when `error` is set. No toast
 * for loads: the error is shown inline. Responses that arrive out of order
 * (a newer refresh already started) are dropped.
 *
 *   const { data, error, pending, refresh } = useLoader(
 *     () => api.bookings.upcoming({ placeId: placeId.value }),
 *     { watch: [placeId] },
 *   )
 *
 * Stale-while-revalidate, for views that stay on screen (kept-alive tabs):
 * `refresh({ silent: true })` keeps `data` and `error` as they are, leaves
 * `pending` false (so no skeleton and no dimming) and sets `refreshing`
 * instead; a failed silent refresh keeps the last good data. `revalidate()`
 * does a silent refresh only when the data is older than `staleAfter`, and
 * `revalidateOnActivate` calls it each time a kept-alive view comes back.
 */
import type { WatchSource } from 'vue'

export interface LoaderOptions {
  /** Reload when any of these change. */
  watch?: WatchSource[]
  /** Load right away (default true). */
  immediate?: boolean
  /** Age in ms after which `revalidate()` reloads (default 30 s). */
  staleAfter?: number
  /** In a kept-alive view: revalidate silently when it is shown again (default false). */
  revalidateOnActivate?: boolean
}

export interface RefreshOptions {
  /** Keep the current data on screen: no `pending`, no error state on failure. */
  silent?: boolean
}

const DEFAULT_STALE_AFTER = 30_000

export function useLoader<T>(fn: () => Promise<T>, opts: LoaderOptions = {}) {
  const data = shallowRef<T | null>(null)
  /** Text for people (errorMessage), or null. */
  const error = ref<string | null>(null)
  /** HTTP status of the last failure (404 → "not found" state; 0 = no connection), or null. */
  const status = ref<number | null>(null)
  const pending = ref(false)
  /** A silent refresh is running: the data on screen is being checked. */
  const refreshing = ref(false)
  /** When `data` last arrived (epoch ms), or null before the first answer. */
  const lastLoadedAt = ref<number | null>(null)
  const staleAfter = opts.staleAfter ?? DEFAULT_STALE_AFTER
  let seq = 0

  // `object` too: bindings like `@saved="refresh"` pass their event payload, which must
  // type-check and must not count as options; only an explicit `silent: true` does.
  async function refresh(options?: RefreshOptions | object): Promise<void> {
    const silent = !!options && 'silent' in options && options.silent === true && data.value !== null
    const id = ++seq
    pending.value = !silent
    refreshing.value = silent
    if (!silent) {
      error.value = null
      status.value = null
    }
    try {
      const result = await fn()
      if (id === seq) {
        data.value = result
        lastLoadedAt.value = Date.now()
        error.value = null
        status.value = null
      }
    }
    catch (e) {
      if (id === seq && !silent) {
        error.value = errorMessage(e)
        status.value = isApiError(e) ? e.statusCode : null
      }
    }
    finally {
      if (id === seq) {
        pending.value = false
        refreshing.value = false
      }
    }
  }

  /** True when there is no data yet or it is older than `staleAfter`. */
  function isStale(): boolean {
    return lastLoadedAt.value === null || Date.now() - lastLoadedAt.value >= staleAfter
  }

  /**
   * Silent refresh when the data is stale (or `force`) and nothing is loading
   * already. Without data (first load, or an error on screen) it does nothing:
   * there is nothing to keep, and the view offers its own retry.
   */
  function revalidate(force = false): Promise<void> {
    if (data.value === null || pending.value || refreshing.value || (!force && !isStale())) return Promise.resolve()
    return refresh({ silent: true })
  }

  /**
   * Put a known-good value on screen now (e.g. what a mutation returned),
   * dropping any answer still in flight. Follow with `revalidate(true)` to
   * confirm it with the server quietly.
   */
  function mutate(update: (current: T | null) => T): void {
    seq++
    data.value = update(data.value)
    lastLoadedAt.value = Date.now()
    pending.value = false
    refreshing.value = false
    error.value = null
    status.value = null
  }

  if (opts.watch?.length) watch(opts.watch, () => void refresh(), { deep: true })
  // A late answer after the component is gone must not write anything.
  if (getCurrentScope()) onScopeDispose(() => void seq++)
  // onActivated also runs on the first mount; revalidate() skips it while the first load has no data.
  if (opts.revalidateOnActivate && getCurrentInstance()) onActivated(() => void revalidate())
  if (opts.immediate !== false) void refresh()

  return { data, error, status, pending, refreshing, lastLoadedAt, refresh, revalidate, isStale, mutate }
}
