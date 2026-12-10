/**
 * TEMPORARY STUB on feat/foundation so the layouts compile and render in
 * isolation. The real implementation (GET /auth/me through the BFF, login,
 * logout, role helpers) lands from feat/api-layer and replaces this file.
 */
import type { AuthUserResponse, UserRole } from '#shared/types/api'

export function useSession() {
  const user = useState<AuthUserResponse | null>('session-user', () => ({
    id: '00000000-0000-4000-8000-000000000000',
    email: 'dara.sok@example.com',
    name: 'Dara Sok',
    role: 'USER',
    emailVerifiedAt: null,
  }))
  const role = computed<UserRole | null>(() => user.value?.role ?? null)
  const isMember = computed(() => role.value === 'USER')
  const isStaff = computed(() => role.value === 'ADMIN' || role.value === 'SUPER_ADMIN')
  const isSuperAdmin = computed(() => role.value === 'SUPER_ADMIN')

  async function logout() {
    user.value = null
    await navigateTo('/login')
  }

  async function logoutAll() {
    await logout()
  }

  return { user, role, isMember, isStaff, isSuperAdmin, logout, logoutAll }
}
