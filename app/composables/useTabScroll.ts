/**
 * Keeps a kept-alive tab's scroll position: tracked while the tab is on
 * screen, put back when it is shown again (top on the first visit). Pair it
 * with `definePageMeta({ keepalive: true, scrollToTop: false })` so the router
 * does not scroll to the top after this has restored the position.
 */
import { useEventListener } from '@vueuse/core'

export function useTabScroll() {
  let saved = 0
  let active = false

  useEventListener(window, 'scroll', () => {
    if (active) saved = window.scrollY
  }, { passive: true })

  onActivated(() => {
    active = true
    const top = saved
    window.scrollTo({ top, left: 0, behavior: 'instant' })
    // Rows that lay out a frame later (fonts, images) can clamp the first attempt.
    requestAnimationFrame(() => {
      if (active && Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, left: 0, behavior: 'instant' })
    })
  })
  onDeactivated(() => {
    active = false
  })
}
