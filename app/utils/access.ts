/**
 * Who may open a page. Pages declare it with definePageMeta; the global
 * middleware (app/middleware/access.global.ts) enforces it.
 *
 *   definePageMeta({ access: 'member' })
 *
 * guest   signed-out screens (login, register, forgot password); signed-in users go to their home
 * public  anyone, signed in or not
 * member  USER only
 * staff   ADMIN or SUPER_ADMIN
 * super   SUPER_ADMIN only
 * (none)  any signed-in user
 *
 * The API enforces roles on every call; this only decides where people land.
 */
import type { UserRole } from '#shared/types/api'

export type PageAccess = 'guest' | 'public' | 'member' | 'staff' | 'super'

declare module '#app' {
  interface PageMeta {
    /** Who may open this page. Default: any signed-in user. */
    access?: PageAccess
  }
}

export const isStaffRole = (role: UserRole | null | undefined) => role === 'ADMIN' || role === 'SUPER_ADMIN'

/** Where a role starts: the member app, the staff console, or the sign-in screen. */
export function homeFor(role: UserRole | null | undefined): string {
  if (!role) return '/login'
  return role === 'USER' ? '/' : '/admin'
}

/** May someone with `role` (null = signed out) open a page that declares `access`? */
export function canAccess(access: PageAccess | undefined, role: UserRole | null | undefined): boolean {
  switch (access) {
    case 'public': return true
    case 'guest': return !role
    case 'member': return role === 'USER'
    case 'staff': return isStaffRole(role)
    case 'super': return role === 'SUPER_ADMIN'
    default: return !!role
  }
}

/** A `?redirect=` value that is safe to follow: an in-app path, never another origin. */
export function safeRedirect(value: unknown): string | null {
  const v = Array.isArray(value) ? value[0] : value
  if (typeof v !== 'string' || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\')) return null
  return v
}
