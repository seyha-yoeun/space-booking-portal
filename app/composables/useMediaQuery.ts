/**
 * Reactive `matchMedia`. Prefer CSS breakpoints; use this only when markup must
 * differ (e.g. the console detail panel becomes a slide-over below 1280 px).
 *
 *   const wide = useMediaQuery('(min-width: 1280px)')
 */
export function useMediaQuery(query: string): Readonly<Ref<boolean>> {
  const matches = ref(false)
  if (import.meta.client) {
    const mql = window.matchMedia(query)
    matches.value = mql.matches
    const update = (e: MediaQueryListEvent) => (matches.value = e.matches)
    mql.addEventListener('change', update)
    if (getCurrentScope()) onScopeDispose(() => mql.removeEventListener('change', update))
  }
  return readonly(matches)
}
