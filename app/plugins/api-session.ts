/**
 * When the BFF reports that the session ended (`x-session-ended` on any API
 * answer), forget the user and leave pages that need a session:
 * expired → /login?redirect=<current page>; revoked by the user's own action
 * (account closed, password changed, this device signed out) → /login.
 */
import { onSessionEnded } from '~/api/http'

export default defineNuxtPlugin((nuxtApp) => {
  onSessionEnded((reason) => {
    void nuxtApp.runWithContext(async () => {
      const session = useSession()
      const wasSignedIn = !!session.user.value
      session.clear()
      const route = useRouter().currentRoute.value
      // Signed out already (the first /auth/me) or on a page anyone may see: nothing to leave.
      if (!wasSignedIn || canAccess(route.meta.access, null)) return
      await navigateTo(reason === 'expired' ? { path: '/login', query: { redirect: route.fullPath } } : '/login')
    })
  })
})
