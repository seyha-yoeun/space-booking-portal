/**
 * Enforces `definePageMeta({ access })` (see app/utils/access.ts) on every
 * navigation. The session is loaded once, before the first page resolves.
 * Signed out → /login?redirect=<path>; wrong role → the role's home;
 * signed in on a guest page → the role's home.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const session = useSession()
  try {
    await session.load()
  }
  catch (e) {
    // Offline or the API is down: an error page, not a misleading sign-in screen.
    return abortNavigation(createError({ statusCode: isApiError(e) && e.statusCode ? e.statusCode : 503, statusMessage: errorMessage(e), fatal: true }))
  }

  const access = to.meta.access
  const role = session.role.value
  if (canAccess(access, role)) return
  if (!role) return navigateTo({ path: '/login', query: { redirect: to.fullPath } })
  return navigateTo(homeFor(role))
})
