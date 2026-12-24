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
 */
import type { WatchSource } from 'vue'

export interface LoaderOptions {
  /** Reload when any of these change. */
  watch?: WatchSource[]
  /** Load right away (default true). */
  immediate?: boolean
}

export function useLoader<T>(fn: () => Promise<T>, opts: LoaderOptions = {}) {
  const data = shallowRef<T | null>(null)
  /** Text for people (errorMessage), or null. */
  const error = ref<string | null>(null)
  /** HTTP status of the last failure (404 → "not found" state; 0 = no connection), or null. */
  const status = ref<number | null>(null)
  const pending = ref(false)
  let seq = 0

  async function refresh(): Promise<void> {
    const id = ++seq
    pending.value = true
    error.value = null
    status.value = null
    try {
      const result = await fn()
      if (id === seq) data.value = result
    }
    catch (e) {
      if (id === seq) {
        error.value = errorMessage(e)
        status.value = isApiError(e) ? e.statusCode : null
      }
    }
    finally {
      if (id === seq) pending.value = false
    }
  }

  if (opts.watch?.length) watch(opts.watch, () => void refresh(), { deep: true })
  // A late answer after the component is gone must not write anything.
  if (getCurrentScope()) onScopeDispose(() => void seq++)
  if (opts.immediate !== false) void refresh()

  return { data, error, status, pending, refresh }
}
