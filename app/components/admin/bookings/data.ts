/**
 * Data for the bookings console. Booking responses carry only `userId` and the
 * seat's place, so names and policies come from a small session cache: unique
 * ids are fetched in parallel once (GET /admin/users/:id, GET /places/:id) and
 * shared by every row, panel and the overview.
 */
import type {
  AdminBookingsQuery, AreaResponse, BookingPolicy, BookingResponse, PageResponse, PlaceDetailResponse, UserDetailResponse,
} from '#shared/types/api'
import { DEFAULT_POLICY } from '#shared/domain'
import { api } from '~/api'
import type { GroupDef } from './model'

/** `null` = looked up and not available (deleted account, inactive place). */
type Cache<T> = Record<string, T | null>

const inflight = new Map<string, Promise<unknown>>()

function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = inflight.get(key) as Promise<T> | undefined
  if (!p) {
    p = load().finally(() => inflight.delete(key))
    inflight.set(key, p)
  }
  return p
}

export function useBookingDirectory() {
  const users = useState<Cache<UserDetailResponse>>('admin-bookings:users', () => ({}))
  const places = useState<Cache<PlaceDetailResponse>>('admin-bookings:places', () => ({}))
  const areas = useState<Cache<AreaResponse[]>>('admin-bookings:areas', () => ({}))

  async function fill<T>(cache: Ref<Cache<T>>, prefix: string, ids: Iterable<string>, load: (id: string) => Promise<T>, force = false) {
    const missing = [...new Set(ids)].filter(id => id && (force || !(id in cache.value)))
    await Promise.all(missing.map(id => once(`${prefix}:${id}`, async () => {
      try {
        const value = await load(id)
        cache.value = { ...cache.value, [id]: value }
      }
      catch {
        cache.value = { ...cache.value, [id]: null }
      }
    })))
  }

  return {
    user: (id: string | null | undefined) => (id ? users.value[id] : undefined),
    place: (id: string | null | undefined) => (id ? places.value[id] : undefined),
    areasOf: (placeId: string) => areas.value[placeId],
    /** The place's booking policy, or the backend defaults while it loads. */
    policy: (placeId: string): BookingPolicy => places.value[placeId]?.bookingPolicy ?? DEFAULT_POLICY,
    ensureUsers: (ids: Iterable<string>, force = false) => fill(users, 'user', ids, id => api.admin.users.get(id), force),
    ensurePlaces: (ids: Iterable<string>) => fill(places, 'place', ids, id => api.places.get(id)),
    ensureAreas: (placeId: string) => fill(areas, 'areas', [placeId], async id => (await api.places.areas(id, { limit: 100 })).items),
    /** Members and places of a list of bookings. */
    ensureFor: (bookings: BookingResponse[]) => Promise.all([
      fill(users, 'user', bookings.map(b => b.userId), id => api.admin.users.get(id)),
      fill(places, 'place', bookings.map(b => b.seat.placeId), id => api.places.get(id)),
    ]),
  }
}

export type Page = PageResponse<BookingResponse>

const EMPTY = (page: number, limit: number): Page => ({ items: [], page, limit, total: 0 })
const iso = (t: number) => new Date(t).toISOString()

/** Rows `offset … offset + limit` of a list, from at most two API pages. */
async function listRange(q: AdminBookingsQuery, offset: number, limit: number): Promise<Page> {
  const first = Math.floor(offset / limit) + 1
  const a = await api.admin.bookings.list({ ...q, page: first, limit })
  const skip = offset % limit
  if (!skip) return a
  const b = a.total > first * limit ? await api.admin.bookings.list({ ...q, page: first + 1, limit }) : EMPTY(first + 1, limit)
  return { items: [...a.items, ...b.items].slice(skip, skip + limit), page: first, limit, total: a.total }
}

export interface GroupContext {
  now: Date
  /** The day being looked at, if any ([from, to) UTC). */
  range?: { from: string, to: string }
  /** place, member and seat filters. */
  base: AdminBookingsQuery
}

/**
 * One page of a status group. "Not checked in yet" and "Reserved" are both
 * PENDING, split at now: the API filters by overlap, so a reserved query from
 * now also returns the late bookings that are still running; they sort first
 * (start ascending) and are skipped exactly.
 */
export async function fetchGroup(def: GroupDef, ctx: GroupContext, page: number, limit: number): Promise<Page> {
  const now = ctx.now.getTime()
  const nowPlus = now + 1
  const sort = { sortBy: 'startAt' as const, order: def.order }
  const from = ctx.range?.from
  const to = ctx.range?.to

  if (def.key === 'late') {
    if (from && Date.parse(from) >= nowPlus) return EMPTY(page, limit)
    const end = to ? Math.min(Date.parse(to), nowPlus) : nowPlus
    return api.admin.bookings.list({ ...ctx.base, ...sort, status: 'PENDING', from, to: iso(end), page, limit })
  }

  if (def.key === 'reserved') {
    const start = Math.max(from ? Date.parse(from) : now, now)
    if (to && Date.parse(to) <= start) return EMPTY(page, limit)
    const q: AdminBookingsQuery = { ...ctx.base, ...sort, status: 'PENDING', from: iso(start), to }
    const running = start === now
      ? (await api.admin.bookings.list({ ...ctx.base, status: 'PENDING', from: iso(now), to: iso(nowPlus), limit: 1 })).total
      : 0
    const res = await listRange(q, running + (page - 1) * limit, limit)
    return { items: res.items.filter(b => Date.parse(b.startAt) > now), page, limit, total: Math.max(0, res.total - running) }
  }

  return api.admin.bookings.list({ ...ctx.base, ...sort, status: def.status, from, to, page, limit })
}

export interface ViewCounts {
  today: number
  attention: number
  upcoming: number
  all: number
  /** Unfiltered, for the sidebar badge. */
  overdue: number
}

/** Tab counts under the place / member / seat filters (not date or status). */
export async function fetchCounts(base: AdminBookingsQuery, now: Date, today: { from: string, to: string }): Promise<ViewCounts> {
  const total = async (q: AdminBookingsQuery) => (await api.admin.bookings.list({ ...base, ...q, limit: 1 })).total
  const nowPlus = iso(now.getTime() + 1)
  const filtered = Boolean(base.placeId || base.userId || base.seatId)
  const [day, overdue, late, pending, all, overdueAll] = await Promise.all([
    total(today),
    total({ status: 'CHECKOUT_OVERDUE' }),
    total({ status: 'PENDING', to: nowPlus }),
    total({ status: 'PENDING' }),
    total({}),
    filtered ? api.admin.bookings.list({ status: 'CHECKOUT_OVERDUE', limit: 1 }).then(r => r.total) : Promise.resolve(-1),
  ])
  return {
    today: day,
    attention: overdue + late,
    upcoming: Math.max(0, pending - late),
    all,
    overdue: overdueAll < 0 ? overdue : overdueAll,
  }
}
