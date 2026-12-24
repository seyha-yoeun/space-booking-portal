/**
 * Who is signed in, and the sign-in / sign-out actions. The one entry point
 * for pages, layouts and components (state lives in the Pinia store
 * app/stores/session.ts).
 *
 *   const session = useSession()
 *   session.user.value?.name        session.isStaff.value
 *   await session.login({ email, password })   // navigates to ?redirect= or the role's home
 *   await session.logout()
 *
 * The global middleware loads the session once before the first page
 * resolves, so pages can read `user` synchronously.
 */
import { storeToRefs } from 'pinia'
import type { AuthUserResponse, UserRole } from '#shared/types/api'
import { useSessionStore } from '~/stores/session'

export function useSession() {
  const store = useSessionStore()
  const { user, ready, role, isMember, isStaff, isSuperAdmin } = storeToRefs(store)
  return {
    /** The signed-in user as GET /auth/me returns it, or null. Read-only: use setUser(). */
    user: readonly(user) as Readonly<Ref<AuthUserResponse | null>>,
    role,
    /** USER: the member app. */
    isMember,
    /** ADMIN or SUPER_ADMIN: the staff console. */
    isStaff,
    isSuperAdmin,
    /** The first GET /auth/me has answered. */
    ready: readonly(ready),
    load: store.load,
    login: store.login,
    logout: store.logout,
    logoutAll: store.logoutAll,
    setUser: store.setUser,
    clear: store.clear,
    /** '/' for USER, '/admin' for staff, '/login' when signed out. */
    homeFor: (r: UserRole | null | undefined = role.value) => homeFor(r),
  }
}
