/**
 * A newest-first list read page by page with "Load more". `refresh()` re-reads
 * the first page and merges it in by id (new items in front, changed ones
 * replaced), so a quiet refresh never empties the list or drops pages already
 * loaded. Pages that shift because new items arrived only repeat items, which
 * are dropped by id.
 */
import type { PageResponse } from '#shared/types/api'
import { errorMessage } from '~/api'

export function useFeed<T extends { id: string }>(fetchPage: (page: number, limit: number) => Promise<PageResponse<T>>, limit = 20) {
  const items = shallowRef<T[]>([])
  const total = ref(0)
  /** The first page has answered at least once. */
  const loaded = ref(false)
  /** The last first-page read failed (shown only while nothing is loaded). */
  const error = ref<string | null>(null)
  const pending = ref(false)
  const loadingMore = ref(false)
  const moreError = ref<string | null>(null)
  const pages = ref(0)
  let seq = 0

  const hasMore = computed(() => loaded.value && pages.value * limit < total.value)

  async function refresh(): Promise<void> {
    const id = ++seq
    pending.value = true
    error.value = null
    try {
      const res = await fetchPage(1, limit)
      if (id !== seq) return
      if (loaded.value) {
        const fresh = new Set(res.items.map(i => i.id))
        items.value = [...res.items, ...items.value.filter(i => !fresh.has(i.id))]
      }
      else {
        items.value = res.items
        pages.value = 1
      }
      total.value = res.total
      loaded.value = true
    }
    catch (e) {
      if (id === seq) error.value = errorMessage(e)
    }
    finally {
      if (id === seq) pending.value = false
    }
  }

  async function loadMore(): Promise<void> {
    if (loadingMore.value || !hasMore.value) return
    loadingMore.value = true
    moreError.value = null
    try {
      const res = await fetchPage(pages.value + 1, limit)
      const known = new Set(items.value.map(i => i.id))
      items.value = [...items.value, ...res.items.filter(i => !known.has(i.id))]
      pages.value++
      total.value = res.total
    }
    catch (e) {
      moreError.value = errorMessage(e)
    }
    finally {
      loadingMore.value = false
    }
  }

  return { items, total, loaded, error, pending, loadingMore, moreError, hasMore, refresh, loadMore }
}
