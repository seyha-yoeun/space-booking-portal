/**
 * Route map for both apps. Feature branches add pages at these paths; the
 * layouts read these lists, so navigation stays in one place.
 */
export interface NavItem {
  label: string
  to: string
  icon: string
  /** Extra path prefixes that keep this item highlighted (e.g. /places/* under "Find a seat"). */
  match?: string[]
  /** Key into the console counts (`useConsoleCounts`). */
  count?: ConsoleCountKey
  /** Only for SUPER_ADMIN. */
  superOnly?: boolean
}

export interface NavGroup { label: string, items: NavItem[] }

export type ConsoleCountKey = 'overdue' | 'adminRequests'

/** Member app: top navigation (desktop). */
export const MEMBER_NAV: NavItem[] = [
  { label: 'Find a seat', to: '/', icon: 'i-lucide-search', match: ['/places'] },
  { label: 'My bookings', to: '/bookings', icon: 'i-lucide-ticket' },
  { label: 'Alerts', to: '/alerts', icon: 'i-lucide-bell' },
]

/** Member app: bottom tab bar (phone). */
export const MEMBER_TABS: NavItem[] = [
  { label: 'Find', to: '/', icon: 'i-lucide-search', match: ['/places'] },
  { label: 'Bookings', to: '/bookings', icon: 'i-lucide-ticket' },
  { label: 'Alerts', to: '/alerts', icon: 'i-lucide-bell' },
  { label: 'Account', to: '/account', icon: 'i-lucide-circle-user' },
]

/** Staff console sidebar. */
export const CONSOLE_NAV: NavGroup[] = [
  {
    label: 'Operations',
    items: [
      { label: 'Overview', to: '/admin', icon: 'i-lucide-layout-grid' },
      { label: 'Bookings', to: '/admin/bookings', icon: 'i-lucide-calendar-days', count: 'overdue' },
      { label: 'Places & seats', to: '/admin/places', icon: 'i-lucide-map' },
    ],
  },
  {
    label: 'People',
    items: [
      { label: 'Users', to: '/admin/users', icon: 'i-lucide-users', count: 'adminRequests' },
      { label: 'Roles', to: '/admin/roles', icon: 'i-lucide-key-round' },
    ],
  },
  {
    label: 'Integrations',
    items: [
      { label: 'API clients', to: '/admin/api-clients', icon: 'i-lucide-plug' },
      { label: 'Library sync', to: '/admin/library', icon: 'i-lucide-refresh-cw' },
    ],
  },
]

/** Is `item` the current section for `path`? Root paths ('/', '/admin') match exactly. */
export function isNavActive(item: NavItem, path: string): boolean {
  const roots = ['/', '/admin']
  const hit = (prefix: string) => (roots.includes(prefix) ? path === prefix : path === prefix || path.startsWith(`${prefix}/`))
  return hit(item.to) || (item.match ?? []).some(hit)
}
