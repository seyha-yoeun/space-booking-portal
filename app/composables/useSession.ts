/**
 * Who is signed in, and the sign-in / sign-out actions. The one entry point
 * for pages, layouts and components (state lives in app/stores/session.ts).
 *
 *   const session = useSession()
 *   session.user.value?.name        session.isStaff.value
 *   await session.login({ email, password })   // navigates to ?redirect= or the role's home
 *   await session.logout()
 *
 * The global middleware loads the session once before the first page
 * resolves, so pages can read `user` synchronously.
 */
import type { AuthUserResponse, UserRole } from '#shared/types/api'
import { useSessionStore } from '~/stores/session'

export function useSession() {
  const { state, getters, actions } = useSessionStore()
  return {
    /** The signed-in user as GET /auth/me returns it, or null. Read-only: use setUser(). */
    user: readonly(state.user) as Readonly<Ref<AuthUserResponse | null>>,
    role: getters.role,
    /** USER: the member app. */
    isMember: getters.isMember,
    /** ADMIN or SUPER_ADMIN: the staff console. */
    isStaff: getters.isStaff,
    isSuperAdmin: getters.isSuperAdmin,
    /** The first GET /auth/me has answered. */
    ready: readonly(state.ready),
    ...actions,
    /** '/' for USER, '/admin' for staff, '/login' when signed out. */
    homeFor: (role: UserRole | null | undefined = getters.role.value) => homeFor(role),
  }
}
