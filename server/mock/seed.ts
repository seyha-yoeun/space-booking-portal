/**
 * Builds the mock database relative to "now", so check-in windows, overdue
 * checkouts and no-shows are live whenever the dev server starts.
 * Deterministic: the same seed gives the same people, places and patterns.
 * Places, areas and seats match the approved design boards (docs/design).
 *
 * Demo accounts use the backend's seed ids and credentials
 * (space-booking-api src/database/seeds/sql/002-demo-users.sql, 003-demo-super-admin.sql),
 * so the same logins work against a seeded real backend. Every other seeded
 * member signs in with MEMBER_PASSWORD. All other names and emails are fictional.
 */
import type { BookingPolicy, BookingStatus, OpeningHour, PlaceType, SeatFeatures, UserRole } from '#shared/types/api'
import { DEFAULT_POLICY } from '#shared/domain'
import { addDaysToKey, ceilToSlot, DAY, floorToSlot, HOUR, localDateKey, localParts, MINUTE, openingWindows } from '#shared/utils/time'
import type { BookingEventRow, BookingRow, Db, NotificationRow, PlaceRow, SeatRow, UserRow } from './schema'

export const PERSONAS = {
  user: { id: '44444444-4444-4444-8444-000000000002', email: 'user@demo.local', password: 'User@12345', name: 'Dara Sok' },
  user2: { id: '44444444-4444-4444-8444-000000000003', email: 'user2@demo.local', password: 'User@12345', name: 'Bopha Meas' },
  admin: { id: '44444444-4444-4444-8444-000000000001', email: 'admin@demo.local', password: 'Admin@12345', name: 'Vanna Chea' },
  superAdmin: { id: '44444444-4444-4444-8444-000000000000', email: 'superadmin@demo.local', password: 'SuperAdmin@12345', name: 'Sophea Lim' },
} as const
/** Password of every other seeded member (mock only). */
export const MEMBER_PASSWORD = 'User@12345'
/** One-time LMS link code that POST /integrations/library/my-link accepts (mock only). */
export const LMS_LINK_CODE = 'LMS-K7Q2-9F4M-XC81'
export const TZ = 'Asia/Phnom_Penh'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function createSeed(nowDate: Date): Db {
  const r = mulberry32(20261203)
  const now = nowDate.getTime()
  const iso = (t: number) => new Date(t).toISOString()
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1))
  const hex = (n: number) => Array.from({ length: n }, () => '0123456789abcdef'[Math.floor(r() * 16)]).join('')
  const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-${'89ab'[Math.floor(r() * 4)]}${hex(3)}-${hex(12)}`
  const daysAgo = (d: number) => iso(now - d * DAY - int(0, 600) * MINUTE)
  const today = localDateKey(now, TZ)

  // ── Roles: ADMIN=1, USER=2 (SeedRoles migration), SUPER_ADMIN=3, one custom role ──
  const roles = [
    { id: 1, name: 'ADMIN', createdAt: daysAgo(200), updatedAt: daysAgo(200) },
    { id: 2, name: 'USER', createdAt: daysAgo(200), updatedAt: daysAgo(200) },
    { id: 3, name: 'SUPER_ADMIN', createdAt: daysAgo(190), updatedAt: daysAgo(190) },
    { id: 4, name: 'FRONT_DESK', createdAt: daysAgo(40), updatedAt: daysAgo(12) },
  ]

  // ── Users ─────────────────────────────────────────────────────────────────
  const users: UserRow[] = []
  const telegram: Db['telegram'] = []
  type Extra = Partial<UserRow> & { linkedTelegram?: string }
  function user(name: string, email: string, role: UserRole, created: number, extra: Extra = {}, id = uuid()): UserRow {
    const { linkedTelegram, ...rest } = extra
    const row: UserRow = {
      id, name, email, avatarUrl: null, role, isActive: true,
      emailVerifiedAt: daysAgo(created - 0.01), noShowCount: 0,
      adminRequestStatus: null, adminRequestedAt: null,
      createdAt: daysAgo(created), updatedAt: daysAgo(Math.max(0, created - 3)), deletedAt: null,
      password: MEMBER_PASSWORD, googleLinked: false, pendingEmail: null, ...rest,
    }
    users.push(row)
    if (linkedTelegram) telegram.push({ userId: row.id, username: linkedTelegram, linkedAt: daysAgo(Math.max(1, created - 2)) })
    return row
  }
  const slug = (n: string) => n.toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '.')
  const P = PERSONAS

  const dara = user(P.user.name, P.user.email, 'USER', 96, { password: P.user.password, linkedTelegram: 'dara_sok' }, P.user.id)
  const bopha = user(P.user2.name, P.user2.email, 'USER', 70, { password: P.user2.password }, P.user2.id)
  user(P.superAdmin.name, P.superAdmin.email, 'SUPER_ADMIN', 190, { password: P.superAdmin.password }, P.superAdmin.id)
  const vanna = user(P.admin.name, P.admin.email, 'ADMIN', 150, { password: P.admin.password, linkedTelegram: 'vanna_desk' }, P.admin.id)
  const rithy = user('Rithy Heng', 'rithy.heng@example.org', 'ADMIN', 120)
  user('Malis Tep', 'malis.tep@example.org', 'ADMIN', 44, { adminRequestStatus: 'APPROVED', adminRequestedAt: daysAgo(45) })

  const regulars = [
    'Chenda Kim', 'Visal Chhun', 'Kanha Ouk', 'Pisey Long', 'Ratha Nhem', 'Sokunthea Ly',
    'Piseth Mao', 'Nary Prak', 'Chanthou Seng', 'Makara Chan', 'Sovann Keo', 'Sreyleak Hun', 'Vibol Sar',
    'Rachana Sim', 'Sambath Nget', 'Sopheak Ros', 'Mony Kong', 'Channa Vann', 'Kimheng Ung',
    'Emma Laurent', 'Daniel Okafor', 'Lucas Ferreira', 'Hannah Becker', 'Arjun Mehta', 'Sarah Nguyen',
  ]
  for (const [i, n] of regulars.entries()) {
    user(n, `${slug(n)}@example.com`, 'USER', int(3, 160), {
      linkedTelegram: r() < 0.62 ? slug(n).replace('.', '_') : undefined,
      googleLinked: n === 'Emma Laurent' || i % 9 === 4,
    })
  }
  // Google-only account (no password), pending / rejected admin requests,
  // suspended, unverified and closed accounts for the admin console.
  user('Mei Tanaka', 'mei.tanaka@example.com', 'USER', 21, { password: null, googleLinked: true, linkedTelegram: 'mei_t' })
  user('Kosal Yim', 'kosal.yim@example.org', 'USER', 2, { adminRequestStatus: 'PENDING', adminRequestedAt: daysAgo(2) })
  user('Leakhena Pich', 'leakhena.pich@example.org', 'USER', 0.4, { adminRequestStatus: 'PENDING', adminRequestedAt: daysAgo(0.4) })
  user('Samnang Chum', 'samnang.chum@example.org', 'USER', 0.2, { adminRequestStatus: 'PENDING', adminRequestedAt: daysAgo(0.2), emailVerifiedAt: null })
  user('Vuthy Pov', 'vuthy.pov@example.org', 'USER', 30, { adminRequestStatus: 'REJECTED', adminRequestedAt: daysAgo(30) })
  user('Davy Touch', 'davy.touch@example.com', 'USER', 80, { isActive: false })
  user('Tom Whitfield', 'tom.whitfield@example.com', 'USER', 64, { isActive: false })
  user('Lina Chhay', 'lina.chhay@example.com', 'USER', 1, { emailVerifiedAt: null })
  user('Theara Pen', 'theara.pen@example.com', 'USER', 5, { emailVerifiedAt: null })
  user('Borey Lay', 'borey.lay@example.com', 'USER', 140, { deletedAt: daysAgo(9) })
  user('Somaly Tith', 'somaly.tith@example.com', 'USER', 110, { deletedAt: daysAgo(26) })

  // ── Places, areas, seats ──────────────────────────────────────────────────
  const places: PlaceRow[] = []
  const areas: Db['areas'] = []
  const seats: SeatRow[] = []
  const H = (days: number[], open: string, close: string, next = false): OpeningHour[] =>
    days.map(weekday => ({ weekday, openTime: `${open}:00`, closeTime: `${close}:00`, closesNextDay: next }))
  const ALL = [0, 1, 2, 3, 4, 5, 6]
  const WEEK = [1, 2, 3, 4, 5]

  interface AreaSpec {
    name: string
    floor: string | null
    description: string | null
    prefix: string
    count: number
    features: (i: number) => SeatFeatures
    off?: Record<number, 'MAINTENANCE' | 'UNAVAILABLE'>
  }
  function place(spec: {
    name: string
    type: PlaceType
    description: string
    address: string
    lat: number
    lng: number
    hours: OpeningHour[]
    closures?: { in: number, reason: string }[]
    policy?: Partial<BookingPolicy>
    created: number
    isActive?: boolean
    external?: [string, string]
    areas: AreaSpec[]
  }) {
    const p: PlaceRow = {
      id: uuid(), name: spec.name, type: spec.type, description: spec.description, address: spec.address,
      lat: spec.lat, lng: spec.lng, timezone: TZ, isActive: spec.isActive ?? true,
      createdAt: daysAgo(spec.created), updatedAt: daysAgo(Math.max(1, spec.created - 20)), deletedAt: null,
      openingHours: spec.hours,
      closures: (spec.closures ?? []).map(c => ({ date: addDaysToKey(today, c.in), reason: c.reason })),
      policy: { ...DEFAULT_POLICY, ...spec.policy },
      externalSystem: spec.external?.[0] ?? null, externalId: spec.external?.[1] ?? null,
    }
    places.push(p)
    for (const a of spec.areas) {
      const area = { id: uuid(), placeId: p.id, name: a.name, floor: a.floor, description: a.description, isActive: true, createdAt: p.createdAt, updatedAt: p.createdAt, deletedAt: null }
      areas.push(area)
      for (let i = 1; i <= a.count; i++) {
        seats.push({
          id: uuid(), placeId: p.id, areaId: area.id, label: `${a.prefix}${i}`, features: a.features(i),
          status: a.off?.[i] ?? 'ACTIVE', createdAt: p.createdAt, updatedAt: a.off?.[i] ? daysAgo(2) : p.createdAt, deletedAt: null,
        })
      }
    }
    return p
  }

  const central = place({
    name: 'Daun Penh Central Library', type: 'LIBRARY', created: 180, external: ['library', '1'],
    description: 'Four floors of reference collections with silent reading rooms. Library members can link their card to book.',
    address: 'Street 92, Wat Phnom, Daun Penh', lat: 11.5762, lng: 104.9221,
    hours: [...H(WEEK.concat(6), '07:00', '21:00'), ...H([0], '08:00', '17:00')],
    closures: [{ in: 5, reason: 'Staff training day' }, { in: 23, reason: 'Year-end stocktake' }],
    policy: { slotMinutes: 30, maxActivePerUser: 2 },
    areas: [
      { name: 'Quiet reading room', floor: '1', description: 'Silent study. No calls.', prefix: 'Q', count: 12, features: i => ({ power: i % 2 === 0, lamp: true }), off: { 7: 'MAINTENANCE' } },
      { name: 'Group study', floor: '2', description: 'Talking allowed at a low voice.', prefix: 'G', count: 8, features: i => ({ power: true, seats: i <= 4 ? 4 : 2 }) },
      { name: 'Window carrels', floor: '2', description: 'Single desks facing the river.', prefix: 'W', count: 6, features: () => ({ power: true, window: true }) },
    ],
  })
  const bassac = place({
    name: 'Bassac Riverside Reading Room', type: 'LIBRARY', created: 170,
    description: 'A small neighbourhood reading room by the river with a quiet floor and a group floor.',
    address: 'Sothearos Blvd, Tonle Bassac', lat: 11.5564, lng: 104.9282,
    hours: H(ALL, '07:00', '22:00'), closures: [{ in: 132, reason: 'Khmer New Year' }],
    policy: { maxActivePerUser: 5 },
    areas: [
      { name: 'Quiet Zone', floor: '1', description: 'Silent study area', prefix: 'A', count: 5, features: i => ({ power: [1, 2, 5].includes(i), window: [1, 3].includes(i), ...(i === 5 ? { desk: 'large' } : {}) }) },
      { name: 'Group Zone', floor: '2', description: 'Talking allowed', prefix: 'B', count: 5, features: i => ({ power: i <= 2 || i === 5 }), off: { 5: 'MAINTENANCE' } },
    ],
  })
  const monivong = place({
    name: 'Monivong Coworking Loft', type: 'COWORKING', created: 120,
    description: 'Hot desks and focus pods on the third floor. Fast Wi-Fi, printing at the front desk.',
    address: 'Monivong Blvd 128, 3rd floor, Prampi Makara', lat: 11.5649, lng: 104.9165,
    hours: [...H(WEEK, '08:00', '20:00'), ...H([6], '09:00', '18:00')],
    closures: [{ in: 12, reason: 'Building fire inspection' }],
    policy: { slotMinutes: 15, minMinutes: 60, maxMinutes: 480, maxAdvanceDays: 14, maxExtensions: 3, modifyCutoffMinutes: 60, checkinGraceMinutes: 20 },
    areas: [
      { name: 'Hot desks', floor: '3', description: null, prefix: 'D', count: 16, features: i => ({ power: true, monitor: i <= 6 }) },
      { name: 'Focus pods', floor: '3', description: 'Enclosed single pods.', prefix: 'P', count: 4, features: () => ({ power: true, enclosed: true }), off: { 4: 'UNAVAILABLE' } },
      { name: 'Meeting tables', floor: '3', description: 'Shared tables for up to 6.', prefix: 'T', count: 4, features: () => ({ power: true, seats: 6 }) },
    ],
  })
  const cafe = place({
    name: 'Street 240 Study Café', type: 'CAFE', created: 90,
    description: 'Coffee, pastries and study tables. Seats are held for 10 minutes after your start time.',
    address: 'Street 240, Chey Chumneah, Daun Penh', lat: 11.5636, lng: 104.9282,
    hours: H(ALL, '07:00', '21:00'),
    policy: { slotMinutes: 15, maxMinutes: 180, maxAdvanceDays: 3, maxExtensions: 1, modifyCutoffMinutes: 15, checkinGraceMinutes: 10 },
    areas: [
      { name: 'Ground floor', floor: 'G', description: 'Near the counter. Livelier.', prefix: 'C', count: 10, features: i => ({ power: i <= 4, window: i >= 8 }) },
      { name: 'Mezzanine', floor: 'M', description: 'Quieter, up the stairs.', prefix: 'M', count: 6, features: i => ({ power: true, ...(i === 6 ? { sofa: true } : {}) }), off: { 3: 'UNAVAILABLE' } },
    ],
  })
  // Open 24/7, so live operations exist whatever the time of day. A 30-minute
  // grace keeps the seeded "late, not checked in" booking alive for a while,
  // and two active bookings per member leave room to book one more for testing.
  const night = place({
    name: 'Orussey Night Desk', type: 'COWORKING', created: 60,
    description: 'Open around the clock for night-shift workers and students before exams. Staffed desk 24/7.',
    address: 'Street 182, Orussey Market, 7 Makara', lat: 11.5627, lng: 104.9137,
    hours: H(ALL, '00:00', '00:00', true),
    policy: { checkinGraceMinutes: 30, maxActivePerUser: 2 },
    areas: [
      { name: 'Main hall', floor: '1', description: null, prefix: 'N', count: 12, features: i => ({ power: true, monitor: i % 4 === 0 }) },
      { name: 'Silent room', floor: '1', description: 'Phones on silent.', prefix: 'S', count: 6, features: () => ({ power: true, lamp: true }) },
    ],
  })
  const annex = place({
    name: 'Toul Kork Campus Annex', type: 'OTHER', created: 14, isActive: false, external: ['library', '7'],
    description: 'Study annex opening in January. Hidden from members until activated.',
    address: 'Street 315, Boeung Kak 2, Toul Kork', lat: 11.5846, lng: 104.8953,
    hours: H(WEEK, '07:30', '17:30'),
    areas: [{ name: 'Study hall', floor: '1', description: null, prefix: 'H', count: 10, features: () => ({ power: true }) }],
  })

  // ── Bookings ──────────────────────────────────────────────────────────────
  const bookings: BookingRow[] = []
  const events: BookingEventRow[] = []
  const seatById = new Map(seats.map(s => [s.id, s]))
  const placeById = new Map(places.map(p => [p.id, p]))
  const seatOf = (p: PlaceRow, label: string) => seats.find(s => s.placeId === p.id && s.label === label)!
  const overlaps = (seatId: string, s: number, e: number) =>
    bookings.some(b => b.seatId === seatId && new Date(b.startAt).getTime() < e && new Date(b.endAt).getTime() > s)

  interface BookingSpec {
    user: UserRow
    seat: SeatRow
    start: number
    end: number
    status: BookingStatus
    groupId?: string
    created?: number
    manual?: boolean
    reason?: string | null
    cancelledBy?: string
    extensions?: number
    resolvedBy?: string
  }
  function addBooking(o: BookingSpec) {
    const pol = placeById.get(o.seat.placeId)!.policy
    const id = uuid()
    const created = Math.min(o.created ?? o.start - int(2, 72) * HOUR, now - 5 * MINUTE)
    const b: BookingRow = {
      id, groupId: o.groupId ?? id, userId: o.user.id, seatId: o.seat.id, status: o.status, source: 'APP',
      startAt: iso(o.start), endAt: iso(o.end), checkedInAt: null, checkInMethod: null, checkedOutAt: null, checkOutMethod: null,
      cancelledAt: null, cancelledBy: null, cancelReason: null, expiredAt: null, extensionCount: o.extensions ?? 0,
      createdAt: iso(created), idempotencyKey: null,
    }
    const ev = (type: BookingEventRow['type'], at: number, actor: string | null, extra: Partial<BookingEventRow> = {}) =>
      events.push({ id: uuid(), bookingId: id, type, oldStartAt: null, oldEndAt: null, newStartAt: null, newEndAt: null, actorUserId: actor, actorSystem: actor === null, createdAt: iso(at), ...extra })
    ev('CREATED', created, o.user.id, { newStartAt: b.startAt, newEndAt: b.endAt })
    const staff = pick([vanna.id, rithy.id])
    if (['CHECKED_IN', 'CHECKOUT_OVERDUE', 'COMPLETED'].includes(o.status)) {
      const at = Math.min(o.start + int(-12, Math.max(-12, pol.checkinGraceMinutes - 3)) * MINUTE, now - MINUTE)
      b.checkedInAt = iso(at)
      b.checkInMethod = o.manual ? 'MANUAL' : 'QR'
      ev('CHECKED_IN', at, o.manual ? staff : o.user.id)
      if (b.extensionCount > 0) {
        const oldEnd = o.end - b.extensionCount * 30 * MINUTE
        ev('EXTENDED', at + 20 * MINUTE, o.user.id, { oldStartAt: b.startAt, oldEndAt: iso(oldEnd), newStartAt: b.startAt, newEndAt: b.endAt })
      }
    }
    if (o.status === 'CHECKOUT_OVERDUE' || o.resolvedBy) ev('OVERDUE', o.end + pol.overdueAlertMinutes * MINUTE, null)
    if (o.status === 'COMPLETED') {
      const at = o.resolvedBy ? o.end + (pol.overdueAlertMinutes + int(10, 50)) * MINUTE : o.end - int(0, 25) * MINUTE
      b.checkedOutAt = iso(at)
      b.checkOutMethod = o.resolvedBy || o.manual ? 'MANUAL' : 'QR'
      ev(o.resolvedBy ? 'OVERDUE_RESOLVED' : 'CHECKED_OUT', at, o.resolvedBy ?? (o.manual ? staff : o.user.id))
    }
    if (o.status === 'CANCELLED') {
      const latest = Math.min(o.start - pol.modifyCutoffMinutes * MINUTE, now - 10 * MINUTE)
      const at = Math.max(created + 10 * MINUTE, latest - int(0, 20) * HOUR)
      b.cancelledAt = iso(Math.min(at, latest))
      b.cancelledBy = o.cancelledBy ?? o.user.id
      b.cancelReason = o.reason ?? null
      ev('CANCELLED', new Date(b.cancelledAt).getTime(), b.cancelledBy)
    }
    if (o.status === 'EXPIRED') {
      const at = o.start + pol.checkinGraceMinutes * MINUTE
      b.expiredAt = iso(at)
      ev('EXPIRED', at, null)
    }
    bookings.push(b)
    return b
  }
  const at = (dayOffset: number, hhmm: string) => new Date(`${addDaysToKey(today, dayOffset)}T${hhmm}:00+07:00`).getTime()

  // Dara (user@demo.local): check-in opens within minutes, a two-seat booking
  // tomorrow, one at the coworking loft, and a believable history.
  const soon = ceilToSlot(new Date(now + 20 * MINUTE), 15, TZ).getTime()
  addBooking({ user: dara, seat: seatOf(night, 'S3'), start: soon, end: soon + 2 * HOUR, status: 'PENDING', created: now - 26 * HOUR })
  const group = uuid()
  addBooking({ user: dara, seat: seatOf(bassac, 'A2'), start: at(1, '14:00'), end: at(1, '16:00'), status: 'PENDING', groupId: group, created: now - 5 * HOUR })
  addBooking({ user: dara, seat: seatOf(bassac, 'A3'), start: at(1, '14:00'), end: at(1, '16:00'), status: 'PENDING', groupId: group, created: now - 5 * HOUR })
  let k = 3
  while (!monivong.openingHours.some(h => h.weekday === new Date(`${addDaysToKey(today, k)}T12:00:00Z`).getUTCDay())) k++
  addBooking({ user: dara, seat: seatOf(monivong, 'D7'), start: at(k, '09:00'), end: at(k, '13:00'), status: 'PENDING', created: now - 2 * HOUR })
  const history: [PlaceRow, string, number, string, number, BookingStatus, Partial<BookingSpec>?][] = [
    [bassac, 'A1', 1, '09:00', 180, 'COMPLETED'],
    [central, 'W2', 2, '13:30', 150, 'COMPLETED', { extensions: 1 }],
    [cafe, 'M2', 3, '16:00', 90, 'CANCELLED', { reason: 'Plans changed' }],
    [bassac, 'A5', 4, '08:00', 240, 'COMPLETED'],
    [central, 'Q4', 6, '10:00', 120, 'EXPIRED'],
    [night, 'N4', 7, '19:00', 240, 'COMPLETED', { resolvedBy: P.admin.id }],
    [bassac, 'A1', 8, '09:00', 180, 'COMPLETED'],
    [cafe, 'C2', 10, '15:15', 120, 'COMPLETED'],
    [monivong, 'D3', 11, '09:00', 300, 'COMPLETED'],
    [bassac, 'A2', 12, '14:00', 120, 'COMPLETED', { manual: true }],
    [central, 'W5', 13, '09:30', 180, 'CANCELLED', { reason: 'Seat under maintenance', cancelledBy: P.admin.id }],
    [bassac, 'A1', 14, '10:00', 120, 'COMPLETED'],
  ]
  for (const [p, label, ago, hhmm, mins, status, extra] of history) {
    const s = at(-ago, hhmm)
    addBooking({ user: dara, seat: seatOf(p, label), start: s, end: s + mins * MINUTE, status, ...extra })
  }

  // Bopha (user2@demo.local): "someone else's booking" for tests.
  addBooking({ user: bopha, seat: seatOf(bassac, 'B1'), start: at(2, '10:00'), end: at(2, '12:00'), status: 'PENDING', created: now - 20 * HOUR })
  addBooking({ user: bopha, seat: seatOf(cafe, 'C5'), start: at(-2, '15:00'), end: at(-2, '17:00'), status: 'COMPLETED' })
  addBooking({ user: bopha, seat: seatOf(bassac, 'B2'), start: at(-5, '09:00'), end: at(-5, '11:00'), status: 'EXPIRED' })

  // Guaranteed live operations at the 24/7 place, whatever the time of day.
  const byName = (n: string) => users.find(u => u.name === n)!
  const slotNow = floorToSlot(new Date(now), 15, TZ).getTime()
  const lateStart = floorToSlot(new Date(now - 2 * MINUTE), 15, TZ).getTime()
  addBooking({ user: byName('Visal Chhun'), seat: seatOf(night, 'N9'), start: slotNow - 165 * MINUTE, end: slotNow - 45 * MINUTE, status: 'CHECKOUT_OVERDUE' })
  addBooking({ user: byName('Pisey Long'), seat: seatOf(night, 'S2'), start: slotNow - 4 * HOUR, end: slotNow - 75 * MINUTE, status: 'CHECKOUT_OVERDUE' })
  addBooking({ user: byName('Chenda Kim'), seat: seatOf(night, 'N2'), start: slotNow - 90 * MINUTE, end: slotNow + 15 * MINUTE, status: 'CHECKED_IN' })
  addBooking({ user: byName('Arjun Mehta'), seat: seatOf(night, 'N5'), start: slotNow - 60 * MINUTE, end: slotNow + 2 * HOUR, status: 'CHECKED_IN' })
  addBooking({ user: byName('Kanha Ouk'), seat: seatOf(night, 'S5'), start: slotNow - 30 * MINUTE, end: slotNow + 90 * MINUTE, status: 'CHECKED_IN', manual: true })
  addBooking({ user: byName('Hannah Becker'), seat: seatOf(night, 'N7'), start: lateStart, end: lateStart + 3 * HOUR, status: 'PENDING' })
  addBooking({ user: byName('Daniel Okafor'), seat: seatOf(night, 'N10'), start: slotNow + HOUR, end: slotNow + 3 * HOUR, status: 'PENDING' })
  addBooking({ user: byName('Sarah Nguyen'), seat: seatOf(night, 'N11'), start: slotNow - 3 * HOUR, end: slotNow - HOUR, status: 'EXPIRED' })

  // Background traffic: every place, two weeks back and a week ahead. The demo
  // members are left out so their limits and lists stay predictable.
  const pool = users.filter(u => u.role === 'USER' && u.isActive && u.emailVerifiedAt && !u.deletedAt && !u.adminRequestStatus && u.id !== dara.id && u.id !== bopha.id)
  const regularsPool = pool.filter(() => r() < 0.7)
  for (const p of places.filter(x => x.isActive)) {
    const pol = p.policy
    const durations = [60, 90, 120, 120, 180, 240].filter(d => d >= pol.minMinutes && d <= pol.maxMinutes && d % pol.slotMinutes === 0)
    for (let off = -14; off <= Math.min(7, pol.maxAdvanceDays); off++) {
      const key = addDaysToKey(today, off)
      const windows = openingWindows(p.openingHours, p.closures, TZ, key, key)
      const base = off < 0 ? 0.5 : off === 0 ? 0.62 : Math.max(0.12, 0.5 - off * 0.06)
      for (const w of windows) {
        for (const seat of seats.filter(s => s.placeId === p.id)) {
          if (seat.status !== 'ACTIVE' && off >= -1) continue
          let cursor = w.start
          while (cursor < w.end) {
            const hour = localParts(cursor, TZ).hh
            const busy = hour < 6 ? 0.08 : hour >= 9 && hour <= 17 ? 1 : 0.6
            if (r() < base * busy * 0.55) {
              const dur = pick(durations) * MINUTE
              const start = cursor + int(0, 2) * pol.slotMinutes * MINUTE
              const end = start + dur
              if (end > w.end) break
              if (!overlaps(seat.id, start, end)) {
                const u = pick(r() < 0.75 ? regularsPool : pool)
                const grace = pol.checkinGraceMinutes * MINUTE
                let status: BookingStatus
                if (end + pol.overdueAlertMinutes * MINUTE <= now) {
                  const x = r()
                  status = x < 0.78 ? 'COMPLETED' : x < 0.88 ? 'CANCELLED' : 'EXPIRED'
                }
                else if (start <= now) {
                  status = now < start + grace ? (r() < 0.6 ? 'CHECKED_IN' : 'PENDING') : (r() < 0.93 ? 'CHECKED_IN' : 'EXPIRED')
                }
                else status = r() < 0.9 ? 'PENDING' : 'CANCELLED'
                if (status === 'EXPIRED' && start + grace > now) status = 'PENDING'
                addBooking({
                  user: u, seat, start, end, status, manual: r() < 0.08,
                  reason: status === 'CANCELLED' ? pick([null, null, 'Plans changed', 'Class rescheduled', 'Feeling unwell']) : null,
                  extensions: status === 'COMPLETED' && r() < 0.06 ? 1 : 0,
                })
              }
              cursor = end + int(0, 3) * pol.slotMinutes * MINUTE
            }
            else cursor += HOUR
          }
        }
      }
    }
  }

  // No-show counters follow expired bookings (once per multi-seat booking).
  for (const u of users) u.noShowCount = new Set(bookings.filter(b => b.userId === u.id && b.status === 'EXPIRED').map(b => b.groupId)).size

  // ── Notifications (one per multi-seat booking; SKIPPED without Telegram) ──
  const notifications: NotificationRow[] = []
  const linked = new Set(telegram.map(t => t.userId))
  const seenGroup = new Set<string>()
  for (const b of bookings) {
    if (seenGroup.has(b.groupId)) continue
    seenGroup.add(b.groupId)
    const pol = placeById.get(seatById.get(b.seatId)!.placeId)!.policy
    const has = linked.has(b.userId)
    const s = new Date(b.startAt).getTime()
    const e = new Date(b.endAt).getTime()
    const add = (type: NotificationRow['type'], when: number, state: 'due' | 'skip' | 'future') => {
      const status = state === 'future' ? 'PENDING' : state === 'skip' || !has ? 'SKIPPED' : 'SENT'
      notifications.push({
        id: uuid(), userId: b.userId, bookingId: b.id, type, channel: 'TELEGRAM', status,
        scheduledAt: iso(when), sentAt: status === 'SENT' ? iso(when + int(2, 40) * 1000) : null,
        attempts: status === 'SENT' ? 1 : 0, lastError: null, createdAt: b.createdAt,
      })
    }
    add('BOOKING_CONFIRMED', new Date(b.createdAt).getTime(), 'due')
    const late = s + 5 * MINUTE
    const remind = e - pol.checkoutReminderMinutes * MINUTE
    if (b.status === 'PENDING') {
      add('LATE_CHECKIN', late, late > now ? 'future' : 'due')
      add('CHECKOUT_REMINDER', remind, 'future')
    }
    if (b.checkedInAt) {
      add('LATE_CHECKIN', late, 'skip')
      add('CHECKED_IN', new Date(b.checkedInAt).getTime(), 'due')
      add('CHECKOUT_REMINDER', remind, remind > now ? 'future' : 'due')
    }
    if (b.status === 'CHECKOUT_OVERDUE' || events.some(x => x.bookingId === b.id && x.type === 'OVERDUE'))
      add('FORGOTTEN_CHECKOUT', e + pol.overdueAlertMinutes * MINUTE, 'due')
    if (b.checkedOutAt) add('CHECKED_OUT', new Date(b.checkedOutAt).getTime(), 'due')
    if (b.cancelledAt) add('BOOKING_CANCELLED', new Date(b.cancelledAt).getTime(), 'due')
    if (b.expiredAt) {
      add('LATE_CHECKIN', late, 'due')
      add('BOOKING_EXPIRED', new Date(b.expiredAt).getTime(), 'due')
    }
  }
  // One delivery failure for the admin view: the user blocked the bot.
  const failing = notifications.find(n => n.userId === byName('Pisey Long').id && n.type === 'FORGOTTEN_CHECKOUT')
  if (failing) Object.assign(failing, { status: 'FAILED', sentAt: null, attempts: 5, lastError: 'Telegram 403: Forbidden: bot was blocked by the user' })

  // ── Sessions on other devices (the browser's own session comes from login) ──
  const UA = {
    winChrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    macSafari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
    linuxFirefox: 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0',
    android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  }
  const sessions: Db['sessions'] = []
  const session = (userId: string, ua: string, ip: string, agoMin: number) => sessions.push({
    id: uuid(), userId, refreshToken: null, userAgent: ua, ip, createdAt: iso(now - agoMin * MINUTE),
    expiresAt: iso(now + 30 * DAY - agoMin * MINUTE), revokedAt: null, replacedById: null,
  })
  session(dara.id, UA.iphone, '198.51.100.73', 190)
  session(dara.id, UA.linuxFirefox, '203.0.113.181', 6 * 24 * 60)
  session(vanna.id, UA.iphone, '198.51.100.12', 22 * 60)
  for (const u of users.filter(x => !x.deletedAt && x.isActive && x.emailVerifiedAt && !sessions.some(s => s.userId === x.id) && x.role === 'USER' && x.id !== bopha.id)) {
    session(u.id, pick([UA.android, UA.iphone, UA.winChrome, UA.macSafari]), `198.51.100.${int(2, 250)}`, int(5, 9000))
    if (r() < 0.35) session(u.id, pick([UA.winChrome, UA.linuxFirefox]), `203.0.113.${int(2, 250)}`, int(600, 20000))
  }

  return {
    roles, users, places, areas, seats, bookings, events, notifications, sessions,
    qrTokens: [], telegram, telegramCodes: [],
    externalLinks: [
      { userId: dara.id, system: 'library', memberId: '88', linkedAt: daysAgo(40), eligible: true },
      { userId: byName('Sokunthea Ly').id, system: 'library', memberId: '131', linkedAt: daysAgo(18), eligible: false },
    ],
    lmsCodes: [{ code: LMS_LINK_CODE, memberId: '204', expiresAt: iso(now + 10 * DAY), usedAt: null }],
    apiClients: [
      { id: uuid(), name: 'LibraFlow LMS', keyPrefix: '3F9kQ2aB', scopes: ['places:read', 'identities:link'], isActive: true, lastUsedAt: iso(now - 4 * MINUTE), createdAt: daysAgo(150), env: 'live' },
      { id: uuid(), name: 'Campus portal (staging)', keyPrefix: 'p7Lw2xNe', scopes: ['places:read'], isActive: true, lastUsedAt: iso(now - 2 * DAY), createdAt: daysAgo(35), env: 'test' },
      { id: uuid(), name: 'Front-desk kiosk (retired)', keyPrefix: 'Zr81mVq0', scopes: ['identities:link'], isActive: false, lastUsedAt: daysAgo(41), createdAt: daysAgo(130), env: 'live' },
    ],
    lmsPlaces: [
      { lmsId: '1', placeId: central.id, revision: 42, outcome: 'applied' },
      { lmsId: '7', placeId: annex.id, revision: 3, outcome: 'stale' },
      { lmsId: '12', placeId: '', revision: 0, outcome: 'rejected', code: 'SEAT_LABEL_CONFLICT' },
    ],
  }
}
