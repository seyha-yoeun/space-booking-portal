/**
 * A computed that keeps its previous value while the new one is equal, so a
 * clock tick or a refetch that changes nothing does not re-render the views
 * that read it (Vue skips dependents when a computed returns the same object).
 *
 *   const order = useStableComputed(() => rank(items.value, now.value), sameItems)
 */
export function useStableComputed<T>(getter: () => T, equals: (a: T, b: T) => boolean = sameJson): ComputedRef<T> {
  return computed<T>((previous) => {
    const next = getter()
    return previous !== undefined && equals(previous, next) ? previous : next
  })
}

/** Equal when they serialise the same (plain data: no Maps, Sets or Dates). */
export function sameJson<T>(a: T, b: T): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b)
}

/** Equal arrays of primitives, element by element. */
export function sameItems<T extends string | number | boolean | null>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}
