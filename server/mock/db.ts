/**
 * The mock database (plain objects in memory, reset when the server restarts)
 * plus the lookups and response mappers shared by the route handlers. Mappers
 * are explicit copies, like the backend's to*Response functions, so internal
 * columns never leak.
 */
import { randomUUID } from 'node:crypto'
import type {
  AreaResponse, BookingResponse, BookingSummary, LinkedAccounts, NotificationResponse, PageResponse,
  PlaceDetailResponse, PlaceResponse, SeatResponse, SortOrder, UserResponse,
} from '#shared/types/api'
import { formatLocal, localDateKey, MINUTE } from '#shared/utils/time'
import { fail } from './http'
import type { AreaRow, BookingRow, Db, NotificationRow, PlaceRow, SeatRow, UserRow } from './schema'
import { createSeed } from './seed'

/** Seeded once per server process, relative to the time the mock is first loaded. */
export const db: Db = createSeed(new Date())

export const uid = () => randomUUID()
export const nowIso = () => new Date().toISOString()
export const ms = (iso: string) => new Date(iso).getTime()

// ── Lookups ────────────────────────────────────────────────────────────────
export const findUser = (id: string) => db.users.find(u => u.id === id)
export const findPlace = (id: string) => db.places.find(p => p.id === id && !p.deletedAt)
export const findSeat = (id: string) => db.seats.find(s => s.id === id && !s.deletedAt)
export const placeOfSeat = (s: SeatRow) => db.places.find(p => p.id === s.placeId)!
export const seatOfBooking = (b: BookingRow) => db.seats.find(s => s.id === b.seatId)!
export const placeOfBooking = (b: BookingRow) => placeOfSeat(seatOfBooking(b))
export const userByEmail = (email: string) => db.users.find(u => u.email.toLowerCase() === email.trim().toLowerCase())

/** Not deleted; `activeOnly` also hides inactive places (the public reads). */
export function requirePlace(id: string, activeOnly = false): PlaceRow {
  const p = findPlace(id)
  if (!p || (activeOnly && !p.isActive)) fail(404, 'Place not found')
  return p
}

/** Seats members can see: not deleted, in an active, non-deleted place. */
export function visibleSeats(): SeatRow[] {
  return db.seats.filter((s) => {
    const p = placeOfSeat(s)
    return !s.deletedAt && !p.deletedAt && p.isActive
  })
}

// ── Lists ──────────────────────────────────────────────────────────────────
export function paginate<T>(rows: T[], page = 1, limit = 20): PageResponse<T> {
  const start = (page - 1) * limit
  return { items: rows.slice(start, start + limit), page, limit, total: rows.length }
}

/** applySort(): ties broken by id so pages are stable. */
export function sortRows<T extends { id: string | number }>(rows: T[], key: (r: T) => string | number, order: SortOrder): T[] {
  const dir = order === 'DESC' ? -1 : 1
  return [...rows].sort((a, b) => {
    const x = key(a)
    const y = key(b)
    if (x < y) return -dir
    if (x > y) return dir
    return a.id < b.id ? -1 : 1
  })
}

/** Default order when sortBy is omitted; `order` alone flips it; any other sortBy without order is ASC. */
export function resolveOrder(sortBy: string | undefined, order: SortOrder | undefined, def: { sortBy: string, order: SortOrder }) {
  const by = sortBy ?? def.sortBy
  return { by, order: order ?? (by === def.sortBy ? def.order : 'ASC' as SortOrder) }
}

/** "A10" after "A9", like the database's natural label order. */
export const naturalLabel = (label: string) => label.replace(/\d+/g, d => d.padStart(4, '0')).toLowerCase()

// ── Mappers ────────────────────────────────────────────────────────────────
export function toPlace(p: PlaceRow): PlaceResponse {
  return {
    id: p.id, name: p.name, type: p.type, description: p.description, address: p.address,
    lat: p.lat, lng: p.lng, timezone: p.timezone, isActive: p.isActive, createdAt: p.createdAt, updatedAt: p.updatedAt,
  }
}

export function toPlaceDetail(p: PlaceRow): PlaceDetailResponse {
  const today = localDateKey(new Date(), p.timezone)
  return {
    ...toPlace(p),
    openingHours: [...p.openingHours].sort((a, b) => a.weekday - b.weekday).map(h => ({ ...h })),
    closures: p.closures.filter(c => c.date >= today).sort((a, b) => a.date.localeCompare(b.date)).map(c => ({ ...c })),
    bookingPolicy: { ...p.policy },
  }
}

export function toArea(a: AreaRow): AreaResponse {
  return {
    id: a.id, placeId: a.placeId, name: a.name, floor: a.floor, description: a.description,
    isActive: a.isActive, createdAt: a.createdAt, updatedAt: a.updatedAt,
  }
}

export function toSeat(s: SeatRow): SeatResponse {
  return {
    id: s.id, placeId: s.placeId, areaId: s.areaId, label: s.label, features: { ...s.features },
    status: s.status, createdAt: s.createdAt, updatedAt: s.updatedAt,
  }
}

export function toBooking(b: BookingRow): BookingResponse {
  const seat = seatOfBooking(b)
  const place = placeOfSeat(seat)
  return {
    id: b.id, groupId: b.groupId, userId: b.userId,
    seat: { id: seat.id, label: seat.label, placeId: place.id, placeName: place.name, timezone: place.timezone },
    status: b.status, source: b.source, startAt: b.startAt, endAt: b.endAt,
    localStartAt: formatLocal(b.startAt, place.timezone), localEndAt: formatLocal(b.endAt, place.timezone),
    checkedInAt: b.checkedInAt, checkInMethod: b.checkInMethod, checkedOutAt: b.checkedOutAt, checkOutMethod: b.checkOutMethod,
    cancelledAt: b.cancelledAt, cancelReason: b.cancelReason, expiredAt: b.expiredAt,
    extensionCount: b.extensionCount, createdAt: b.createdAt,
  }
}

export function toUser(u: UserRow): UserResponse {
  return {
    id: u.id, name: u.name, email: u.email, avatarUrl: u.avatarUrl, role: u.role, isActive: u.isActive,
    emailVerifiedAt: u.emailVerifiedAt, noShowCount: u.noShowCount, adminRequestStatus: u.adminRequestStatus,
    createdAt: u.createdAt, updatedAt: u.updatedAt, deletedAt: u.deletedAt,
  }
}

export function linkedAccounts(userId: string): LinkedAccounts {
  const t = db.telegram.find(x => x.userId === userId)
  return {
    telegram: { linked: !!t, username: t?.username ?? null, linkedAt: t?.linkedAt ?? null },
    external: db.externalLinks.filter(x => x.userId === userId)
      .map(x => ({ system: x.system, memberId: x.memberId, linkedAt: x.linkedAt, eligible: x.eligible })),
  }
}

/** `lastError` only in the admin view. */
export function toNotification(n: NotificationRow, admin = false): NotificationResponse {
  return {
    id: n.id, type: n.type, channel: n.channel, status: n.status, bookingId: n.bookingId, scheduledAt: n.scheduledAt,
    sentAt: n.sentAt, attempts: n.attempts, ...(admin ? { lastError: n.lastError } : {}), createdAt: n.createdAt,
  }
}

/** Per-seat counts (a multi-seat booking counts once per seat), as summaryForUser does. */
export function bookingSummary(userId: string): BookingSummary {
  const mine = db.bookings.filter(b => b.userId === userId)
  const now = Date.now()
  const count = (statuses: string[]) => mine.filter(b => statuses.includes(b.status)).length
  const hours = mine.filter(b => b.status === 'COMPLETED').reduce((h, b) => h + (ms(b.endAt) - ms(b.startAt)) / (60 * MINUTE), 0)
  const byPlace = new Map<string, number>()
  for (const b of mine) {
    if (b.status === 'CANCELLED' || b.status === 'EXPIRED') continue
    const placeId = seatOfBooking(b).placeId
    byPlace.set(placeId, (byPlace.get(placeId) ?? 0) + 1)
  }
  const fav = [...byPlace.entries()]
    .map(([id, n]) => ({ place: db.places.find(p => p.id === id)!, n }))
    .sort((a, b) => b.n - a.n || a.place.name.localeCompare(b.place.name))[0]
  return {
    total: mine.length,
    upcoming: mine.filter(b => b.status === 'PENDING' && ms(b.startAt) > now).length,
    active: count(['CHECKED_IN', 'CHECKOUT_OVERDUE']),
    completed: count(['COMPLETED']),
    cancelled: count(['CANCELLED']),
    expired: count(['EXPIRED']),
    hoursBooked: Math.round(hours * 100) / 100,
    favouritePlace: fav ? { id: fav.place.id, name: fav.place.name, bookings: fav.n } : null,
  }
}
