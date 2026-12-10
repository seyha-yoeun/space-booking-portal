/**
 * Session store: who is signed in. State lives in Nuxt's useState (one
 * instance per app); actions call the BFF through `api.auth`. Tokens are
 * never visible here: they stay in httpOnly cookies.
 *
 * Pinia-ready: `state` (user, ready), `getters` (role, isMember, isStaff,
 * isSuperAdmin) and `actions` (load, login, logout, logoutAll, setUser,
 * clear) map 1:1 onto `defineStore('session', ...)` if Pinia is added later;
 * pages only use `useSession()` (app/composables/useSession.ts), so they would
 * not change.
 */
import type { AuthUserResponse, LoginDto, UserRole } from '#shared/types/api'
import { api } from '~/api'

/** In-flight GET /auth/me, shared by concurrent load() calls. */
let loading: Promise<AuthUserResponse | null> | null = null

export function useSessionStore() {
  // ── State ────────────────────────────────────────────────────────────────
  const user = useState<AuthUserResponse | null>('session:user', () => null)
  /** True once the first GET /auth/me has answered (signed in or not). */
  const ready = useState<boolean>('session:ready', () => false)

  // ── Getters ──────────────────────────────────────────────────────────────
  const role = computed<UserRole | null>(() => user.value?.role ?? null)
  const isMember = computed(() => role.value === 'USER')
  const isStaff = computed(() => isStaffRole(role.value))
  const isSuperAdmin = computed(() => role.value === 'SUPER_ADMIN')

  // ── Actions ──────────────────────────────────────────────────────────────
  /**
   * Asks the BFF who is signed in, once per page load (pass `force` to ask
   * again). 401 means signed out. Other failures (offline, API down) reject,
   * so the caller can show an error instead of a sign-in screen.
   */
  async function load(force = false): Promise<AuthUserResponse | null> {
    if (ready.value && !force) return user.value
    loading ??= api.auth.me()
      .then((u) => {
        user.value = u
        ready.value = true
        return u
      })
      .catch((e: unknown) => {
        if (!isApiError(e) || e.statusCode !== 401) throw e
        user.value = null
        ready.value = true
        return null
      })
      .finally(() => (loading = null))
    return loading
  }

  /**
   * Signs in (the BFF sets the cookies) and, unless `navigate: false`, goes to
   * the page in `?redirect=` when this role may open it, else the role's home.
   * Rejects with ApiError (wrong password, unverified email, suspended...).
   */
  async function login(dto: LoginDto, opts: { navigate?: boolean } = {}): Promise<AuthUserResponse> {
    const { user: u } = await api.auth.login(dto.email, dto.password)
    setUser(u)
    if (opts.navigate !== false) await navigateTo(landingFor(u.role))
    return u
  }

  /** Signs out this browser. Never fails: the BFF clears the cookies even if the API is down. */
  async function logout() {
    await api.auth.logout().catch(() => undefined)
    clear()
    await navigateTo('/login')
  }

  /** Signs out every device. On failure the session stays and a toast says why; resolves false. */
  async function logoutAll(): Promise<boolean> {
    try {
      await api.auth.logoutAll()
    }
    catch (e) {
      useToast().add({ title: 'Couldn’t sign out everywhere', description: errorMessage(e), color: 'error', icon: 'i-lucide-circle-alert' })
      return false
    }
    clear()
    await navigateTo('/login')
    return true
  }

  /** After an action that changes the user (profile saved, email confirmed). */
  function setUser(u: AuthUserResponse | null) {
    user.value = u
    ready.value = true
  }

  /** The session ended elsewhere (expired, revoked): forget the user, keep `ready`. */
  function clear() {
    user.value = null
    ready.value = true
  }

  /** `?redirect=` if it is an in-app page this role may open, else the role's home. */
  function landingFor(r: UserRole): string {
    const router = useRouter()
    const target = safeRedirect(router.currentRoute.value.query.redirect)
    if (target) {
      const resolved = router.resolve(target)
      if (resolved.matched.length && canAccess(resolved.meta.access, r) && resolved.meta.access !== 'guest') return target
    }
    return homeFor(r)
  }

  return {
    state: { user, ready },
    getters: { role, isMember, isStaff, isSuperAdmin },
    actions: { load, login, logout, logoutAll, setUser, clear },
  }
}
