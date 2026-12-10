/**
 * Runs a mutation with a `busy` flag and a toast for the outcome. The error
 * toast shows the backend's message (errorMessage), which is written for
 * people. Resolves to the result (`true` for calls that return nothing, such
 * as 204s) or to undefined on failure, so callers can simply bail out.
 *
 *   const { busy, run } = useAction()
 *   const done = await run(() => api.bookings.cancel(id), { success: 'Booking cancelled' })
 *   if (done) refresh()
 */
export interface ActionMessages<T> {
  /** Success toast title; none when omitted. */
  success?: string | ((result: T) => string)
  description?: string | ((result: T) => string)
  /** Error toast title (the description is the error message). */
  error?: string
}

/** What run() resolves to on success: the result, or `true` when there is none. */
export type ActionResult<T> = undefined extends T ? Exclude<T, undefined> | true : T

export function useAction() {
  const toast = useToast()
  const busy = ref(false)

  async function run<T>(fn: () => Promise<T>, msg: ActionMessages<T> = {}): Promise<ActionResult<T> | undefined> {
    busy.value = true
    try {
      const result = await fn()
      if (msg.success) {
        toast.add({
          title: typeof msg.success === 'function' ? msg.success(result) : msg.success,
          description: typeof msg.description === 'function' ? msg.description(result) : msg.description,
          color: 'success',
          icon: 'i-lucide-circle-check',
        })
      }
      return (result === undefined ? true : result) as ActionResult<T>
    }
    catch (e) {
      toast.add({ title: msg.error ?? 'That didn’t work', description: errorMessage(e), color: 'error', icon: 'i-lucide-circle-alert' })
      return undefined
    }
    finally {
      busy.value = false
    }
  }

  return { busy: readonly(busy), run }
}
