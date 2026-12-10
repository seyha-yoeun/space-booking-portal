/**
 * Bookings, QR check-in / check-out and the admin booking actions:
 * src/bookings (BookingsService, BookingRulesService, BookingQrService,
 * AttendanceService). Rules, statuses and messages follow the backend.
 */
import { randomBytes } from 'node:crypto'
import { renderSVG } from 'uqr'
import type {
  AdminBookingDetailResponse, AdminUpdateBookingStatusDto, AttendanceResponse, BookingGroupResponse, BookingListQuery,
  BookingResponse, BookingScope, BookingStatus, CheckInStatusResponse, CreateBookingDto, ExtendBookingDto, ModifyBookingDto,
  MyBookingsQuery, PageResponse, QrCodesResponse, QrMode, QrPurpose,
} from '#shared/types/api'
import { ACTIVE_STATUSES, BOOKING_STATUSES, CHECKIN_EARLY_MINUTES, FINISHED_STATUSES, MAX_SEATS_PER_BOOKING, SEAT_HOLDING } from '#shared/domain'
import { formatLocal, isAligned, isOpenFor, MINUTE } from '#shared/utils/time'
import { cancelBookings, notify, recordEvent, revokeQr, scheduleReminders, seatFreeFor, skipPending } from '../bookings-core'
import { db, ms, naturalLabel, nowIso, paginate, placeOfBooking, placeOfSeat, resolveOrder, seatOfBooking, sortRows, toBooking, uid } from '../db'
import { fail } from '../http'
import type { AuthUser, Router } from '../router'
import type { BookingRow, PlaceRow } from '../schema'
import {
  arrayMaxSize, arrayMinSize, eachUUID, isArray, isIn, isISO8601, isString, isUUID, maxLength, opt, req, sortable, uuidParam, validate,
} from '../validate'
import type { Schema } from '../validate'

const INVALID_QR = 'This QR code is invalid, already used or expired'
const IDEMPOTENCY_KEY_MAX = 100
// A forgotten checkout can still be closed by QR for this long after the end.
const CHECKOUT_QR_VALID_AFTER_END_MINUTES = 12 * 60
const QR_PAYLOAD = /^sb1\.(g|b)\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.([\w-]{43})$/

const LIST_QUERY: Schema = {
  ...sortable(['startAt', 'createdAt']),
  status: opt(isIn(BOOKING_STATUSES)), placeId: opt(isUUID), from: opt(isISO8601), to: opt(isISO8601),
}
const RANGE: Schema = { startAt: req(isISO8601), endAt: req(isISO8601) }
const SCOPE: Schema = { scope: { checks: [isIn(['booking', 'group'])], optional: true, default: 'booking' } }
const isStaff = (a: AuthUser) => a.role === 'ADMIN' || a.role === 'SUPER_ADMIN'
const STATE_TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  PENDING: ['CHECKED_IN', 'CANCELLED', 'EXPIRED'],
  CHECKED_IN: ['COMPLETED', 'CHECKOUT_OVERDUE'],
  CHECKOUT_OVERDUE: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
}

function assertTransition(from: BookingStatus, to: BookingStatus) {
  if (!STATE_TRANSITIONS[from].includes(to)) fail(409, `Booking is ${from} and can't be changed to ${to}`)
}

// ── Rules (booking-rules.service.ts) ───────────────────────────────────────
function assertAligned(start: number, end: number, p: PlaceRow) {
  if (!isAligned(new Date(start), p.policy.slotMinutes, p.timezone) || !isAligned(new Date(end), p.policy.slotMinutes, p.timezone))
    fail(400, `Start and end must be on ${p.policy.slotMinutes}-minute boundaries`)
}
function assertDuration(start: number, end: number, p: PlaceRow) {
  const minutes = (end - start) / MINUTE
  if (minutes < p.policy.minMinutes || minutes > p.policy.maxMinutes)
    fail(400, `A booking must last between ${p.policy.minMinutes} and ${p.policy.maxMinutes} minutes`)
}
function assertWithinAdvance(start: number, p: PlaceRow) {
  if (start > Date.now() + p.policy.maxAdvanceDays * 24 * 60 * MINUTE) fail(400, `Bookings can be made at most ${p.policy.maxAdvanceDays} days ahead`)
}
function validateNewRange(start: number, end: number, p: PlaceRow) {
  if (Number.isNaN(start) || Number.isNaN(end)) fail(400, 'startAt and endAt must be valid dates')
  if (end <= start) fail(400, 'endAt must be after startAt')
  if (start < Date.now()) fail(400, 'Bookings can\'t start in the past')
  assertAligned(start, end, p)
  assertDuration(start, end, p)
  assertWithinAdvance(start, p)
}
function assertBeforeCutoff(b: BookingRow, p: PlaceRow, action: string) {
  if (Date.now() > ms(b.startAt) - p.policy.modifyCutoffMinutes * MINUTE)
    fail(409, `Bookings can't be ${action} less than ${p.policy.modifyCutoffMinutes} minutes before they start`)
}
function assertOpen(p: PlaceRow, start: number, end: number) {
  if (!isOpenFor(p.openingHours, p.closures, p.timezone, start, end)) fail(400, 'The place is closed during part of this time')
}
/** The no_double_booking exclusion constraint (23P01 → 409). */
function assertSeatsFree(rows: { seatId: string }[], start: number, end: number, ignoreIds: string[] = []) {
  for (const row of rows) {
    if (!seatFreeFor(seatOfBookingSeat(row.seatId), start, end, ignoreIds)) fail(409, 'This seat is already booked for that time')
  }
}
const seatOfBookingSeat = (seatId: string) => db.seats.find(s => s.id === seatId)!
/** Seat still ACTIVE, not deleted, place active: findBookable. */
const isBookableSeat = (seatId: string) => {
  const s = db.seats.find(x => x.id === seatId && !x.deletedAt && x.status === 'ACTIVE')
  const p = s && placeOfSeat(s)
  return !!s && !!p && p.isActive && !p.deletedAt
}
/** Partner-managed place: the linked member must be in good standing. Users who never linked are not restricted. */
function assertPartnerEligibility(userId: string, p: PlaceRow) {
  if (!p.externalSystem) return
  const link = db.externalLinks.find(l => l.userId === userId && l.system === p.externalSystem)
  if (link && link.eligible === false) fail(403, 'Your library membership does not allow booking here (not eligible)')
}

// ── Lookups ────────────────────────────────────────────────────────────────
const bySeatLabel = (rows: BookingRow[]) => [...rows].sort((a, b) => naturalLabel(seatOfBooking(a).label).localeCompare(naturalLabel(seatOfBooking(b).label)))
const groupRows = (groupId: string) => db.bookings.filter(b => b.groupId === groupId)

function groupResponse(b: BookingRow, onlyIds?: string[]): BookingGroupResponse {
  const rows = bySeatLabel(groupRows(b.groupId)).filter(x => !onlyIds || onlyIds.includes(x.id))
  return { groupId: b.groupId, bookings: rows.map(toBooking) }
}

/** Own booking or 404 (never 403, so ids don't leak). */
function owned(auth: AuthUser, bookingId: string | undefined): BookingRow {
  const id = uuidParam(bookingId)
  const b = db.bookings.find(x => x.id === id)
  if (!b || b.userId !== auth.id) fail(404, 'Booking not found')
  return b
}

/** The booking, or for scope=group every seat of it with the same status. */
function targetsOf(auth: AuthUser, bookingId: string | undefined, scope: BookingScope): BookingRow[] {
  const b = owned(auth, bookingId)
  if (scope === 'booking') return [b]
  const group = groupRows(b.groupId).filter(x => x.userId === auth.id && x.status === b.status)
  return group.length ? group : [b]
}

function filterList(rows: BookingRow[], q: BookingListQuery) {
  if (q.from && q.to && ms(q.from) > ms(q.to)) fail(400, '`from` must not be after `to`')
  return rows.filter(b =>
    (!q.status || b.status === q.status)
    && (!q.placeId || seatOfBooking(b).placeId === q.placeId)
    && (!q.from || ms(b.endAt) > ms(q.from))
    && (!q.to || ms(b.startAt) < ms(q.to)))
}

function sortList(rows: BookingRow[], q: BookingListQuery, def: { sortBy: 'startAt' | 'createdAt', order: 'ASC' | 'DESC' }) {
  const { by, order } = resolveOrder(q.sortBy, q.order, def)
  return sortRows(rows, b => (by === 'createdAt' ? b.createdAt : b.startAt), order)
}

/** Default order per list: newest created first for "all", soonest first for upcoming. */
const VIEW_DEFAULT = {
  all: { sortBy: 'createdAt', order: 'DESC' },
  upcoming: { sortBy: 'startAt', order: 'ASC' },
  history: { sortBy: 'startAt', order: 'DESC' },
} as const

function myList(auth: AuthUser, q: MyBookingsQuery & { page: number, limit: number }): PageResponse<BookingResponse> {
  const view = q.view ?? 'all'
  let rows = db.bookings.filter(b => b.userId === auth.id)
  if (view === 'upcoming') rows = rows.filter(b => SEAT_HOLDING.includes(b.status))
  if (view === 'history') rows = rows.filter(b => FINISHED_STATUSES.includes(b.status))
  return paginate(sortList(filterList(rows, q), q, VIEW_DEFAULT[view]).map(toBooking), q.page, q.limit)
}

// ── Attendance ─────────────────────────────────────────────────────────────
function checkInWindow(b: BookingRow) {
  const pol = placeOfBooking(b).policy
  return { opensAt: ms(b.startAt) - CHECKIN_EARLY_MINUTES * MINUTE, closesAt: ms(b.startAt) + pol.checkinGraceMinutes * MINUTE }
}

function applyCheckIn(rows: BookingRow[], actorId: string, method: 'QR' | 'MANUAL') {
  for (const b of rows) {
    b.status = 'CHECKED_IN'
    b.checkedInAt = nowIso()
    b.checkInMethod = method
    recordEvent(b, 'CHECKED_IN', actorId)
  }
  // Other live check-in codes (e.g. per-seat codes after a group scan) die now.
  revokeQr(rows, 'CHECK_IN')
  skipPending(rows, ['LATE_CHECKIN'])
  notify(rows, 'CHECKED_IN')
}

function applyCheckOut(rows: BookingRow[], actorId: string, method: 'QR' | 'MANUAL', event: 'CHECKED_OUT' | 'OVERDUE_RESOLVED' = 'CHECKED_OUT') {
  for (const b of rows) assertTransition(b.status, 'COMPLETED')
  for (const b of rows) {
    b.status = 'COMPLETED'
    b.checkedOutAt = nowIso()
    b.checkOutMethod = method
    recordEvent(b, event, actorId)
  }
  revokeQr(rows)
  skipPending(rows, ['CHECKOUT_REMINDER', 'FORGOTTEN_CHECKOUT'])
  notify(rows, 'CHECKED_OUT')
}

function scan(auth: AuthUser, body: unknown, purpose: QrPurpose): AttendanceResponse {
  const { qr } = validate<{ qr: string }>(body, { qr: req(isString, maxLength(200)) })
  const match = QR_PAYLOAD.exec(qr.trim())
  if (!match) fail(400, INVALID_QR)
  const now = Date.now()
  const live = db.qrTokens.filter(t => t.payload === qr.trim() && t.purpose === purpose && !t.usedAt && !t.revokedAt && ms(t.expiresAt) > now)
  const rows = db.bookings.filter(b => live.some(t => t.bookingId === b.id))
  if (!rows.length) fail(400, INVALID_QR)
  // Users scan their own bookings; staff (ADMIN, SUPER_ADMIN) can scan anyone's.
  if (!isStaff(auth) && rows.some(b => b.userId !== auth.id)) fail(403, 'This QR code belongs to another user')
  if (purpose === 'CHECK_IN') {
    for (const b of rows) {
      const label = seatOfBooking(b).label
      if (b.status !== 'PENDING') fail(409, `Booking for seat ${label} is ${b.status}`)
      const w = checkInWindow(b)
      const tz = placeOfBooking(b).timezone
      if (now < w.opensAt || now > w.closesAt)
        fail(409, `Check-in for seat ${label} is only allowed from ${formatLocal(new Date(w.opensAt), tz)} to ${formatLocal(new Date(w.closesAt), tz)}`)
    }
  }
  for (const t of live) t.usedAt = nowIso()
  if (purpose === 'CHECK_IN') applyCheckIn(rows, auth.id, 'QR')
  else applyCheckOut(rows, auth.id, 'QR')
  return { action: purpose, bookings: bySeatLabel(rows).map(toBooking) }
}

function qrImage(payload: string) {
  const svg = renderSVG(payload, { border: 1, ecc: 'M', whiteColor: '#ffffff', blackColor: '#000000' })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

function issueQr(auth: AuthUser, bookingId: string | undefined, purpose: QrPurpose, mode: QrMode): QrCodesResponse {
  const b = owned(auth, bookingId)
  const pol = placeOfBooking(b).policy
  const now = Date.now()
  const eligible = (x: BookingRow) => purpose === 'CHECK_IN'
    ? x.status === 'PENDING' && now < ms(x.startAt) + pol.checkinGraceMinutes * MINUTE
    : x.status === 'CHECKED_IN' || x.status === 'CHECKOUT_OVERDUE'
  if (!eligible(b)) {
    fail(409, purpose === 'CHECK_IN'
      ? `A check-in QR can't be issued: the booking is ${b.status} or its check-in window has closed`
      : `A check-out QR can't be issued: the booking is ${b.status}, not checked in`)
  }
  const rows = bySeatLabel(groupRows(b.groupId).filter(x => x.userId === auth.id && eligible(x)))
  revokeQr(rows, purpose)
  const expiresAt = (x: BookingRow) => purpose === 'CHECK_IN'
    ? ms(x.startAt) + pol.checkinGraceMinutes * MINUTE
    : Math.max(ms(x.endAt), now) + CHECKOUT_QR_VALID_AFTER_END_MINUTES * MINUTE
  const sets = mode === 'GROUP' && rows.length > 1 ? [rows] : rows.map(x => [x])
  const codes = sets.map((set) => {
    const secret = randomBytes(32).toString('base64url')
    const payload = set.length > 1 ? `sb1.g.${b.groupId}.${secret}` : `sb1.b.${set[0]!.id}.${secret}`
    const expires = new Date(Math.min(...set.map(expiresAt))).toISOString()
    for (const x of set) db.qrTokens.push({ id: uid(), payload, bookingId: x.id, purpose, expiresAt: new Date(expiresAt(x)).toISOString(), usedAt: null, revokedAt: null })
    return { bookingIds: set.map(x => x.id), seatLabels: set.map(x => seatOfBooking(x).label), payload, imageDataUrl: qrImage(payload), expiresAt: expires }
  })
  return { purpose, mode, codes }
}

function adminBooking(bookingId: string | undefined): BookingRow {
  const id = uuidParam(bookingId)
  const b = db.bookings.find(x => x.id === id)
  if (!b) fail(404, 'Booking not found')
  return b
}

export function registerBookingRoutes(r: Router) {
  r.post('/bookings', ['USER'], (ctx): BookingGroupResponse => {
    const dto = validate<CreateBookingDto>(ctx.body, {
      seatIds: req(isArray, arrayMinSize(1), arrayMaxSize(MAX_SEATS_PER_BOOKING), eachUUID), ...RANGE,
    })
    const key = ctx.headers['idempotency-key']?.trim() || null
    if (key && key.length > IDEMPOTENCY_KEY_MAX) fail(400, `Idempotency-Key must be at most ${IDEMPOTENCY_KEY_MAX} characters`)
    if (key) {
      const existing = db.bookings.find(b => b.userId === ctx.auth.id && b.idempotencyKey === key)
      if (existing) {
        // Same key, same request → the original booking; a different request → 422.
        const group = groupRows(existing.groupId)
        const sameSeats = group.length === dto.seatIds.length && dto.seatIds.every(id => group.some(b => b.seatId === id))
        const firstChange = db.events.find(e => e.bookingId === existing.id && (e.type === 'MODIFIED' || e.type === 'EXTENDED'))
        const original = firstChange ? { start: firstChange.oldStartAt!, end: firstChange.oldEndAt! } : { start: existing.startAt, end: existing.endAt }
        if (!sameSeats || ms(original.start) !== ms(dto.startAt) || ms(original.end) !== ms(dto.endAt))
          fail(422, 'Idempotency-Key was already used with a different request')
        return groupResponse(existing)
      }
    }
    if (new Set(dto.seatIds).size !== dto.seatIds.length) fail(400, 'The same seat is listed twice')
    if (!dto.seatIds.every(isBookableSeat)) fail(404, 'One or more seats do not exist or cannot be booked')
    const seats = dto.seatIds.map(seatOfBookingSeat)
    if (new Set(seats.map(s => s.placeId)).size > 1) fail(400, 'All seats in one booking must be in the same place')
    const p = placeOfSeat(seats[0]!)
    const start = ms(dto.startAt)
    const end = ms(dto.endAt)
    assertPartnerEligibility(ctx.auth.id, p)
    validateNewRange(start, end, p)
    assertOpen(p, start, end)
    const active = db.bookings.filter(b => b.userId === ctx.auth.id && ACTIVE_STATUSES.includes(b.status) && seatOfBooking(b).placeId === p.id).length
    if (active + seats.length > p.policy.maxActivePerUser) fail(409, `You can have at most ${p.policy.maxActivePerUser} active bookings at this place`)
    assertSeatsFree(seats.map(s => ({ seatId: s.id })), start, end)
    const groupId = uid()
    const rows = seats.map((s, i) => {
      const b: BookingRow = {
        id: uid(), groupId, userId: ctx.auth.id, seatId: s.id, status: 'PENDING', source: 'APP',
        startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString(), checkedInAt: null, checkInMethod: null,
        checkedOutAt: null, checkOutMethod: null, cancelledAt: null, cancelledBy: null, cancelReason: null,
        expiredAt: null, extensionCount: 0, createdAt: nowIso(), idempotencyKey: i === 0 ? key : null,
      }
      db.bookings.push(b)
      recordEvent(b, 'CREATED', ctx.auth.id, { newStartAt: b.startAt, newEndAt: b.endAt })
      return b
    })
    notify(rows, 'BOOKING_CONFIRMED')
    scheduleReminders(rows)
    return groupResponse(rows[0]!)
  })

  r.get('/bookings', ['USER'], ctx => myList(ctx.auth, validate(ctx.query, { ...LIST_QUERY, view: opt(isIn(['all', 'upcoming', 'history'])) })))
  r.get('/bookings/upcoming', ['USER'], ctx => myList(ctx.auth, { ...validate<BookingListQuery & { page: number, limit: number }>(ctx.query, LIST_QUERY), view: 'upcoming' }))
  r.get('/bookings/history', ['USER'], ctx => myList(ctx.auth, { ...validate<BookingListQuery & { page: number, limit: number }>(ctx.query, LIST_QUERY), view: 'history' }))
  r.get('/bookings/:bookingId', ['USER'], (ctx): BookingResponse => toBooking(owned(ctx.auth, ctx.params.bookingId)))

  r.patch('/bookings/:bookingId', ['USER'], (ctx): BookingGroupResponse => {
    const { scope } = validate<{ scope: BookingScope }>(ctx.query, SCOPE)
    const targets = targetsOf(ctx.auth, ctx.params.bookingId, scope)
    const dto = validate<ModifyBookingDto>(ctx.body, RANGE)
    const p = placeOfBooking(targets[0]!)
    for (const b of targets) {
      if (b.status !== 'PENDING') fail(409, 'Only bookings that have not started can be modified')
      assertBeforeCutoff(b, p, 'modified')
    }
    if (!targets.every(b => isBookableSeat(b.seatId))) fail(409, 'One or more seats of this booking can no longer be booked')
    assertPartnerEligibility(ctx.auth.id, p)
    const start = ms(dto.startAt)
    const end = ms(dto.endAt)
    validateNewRange(start, end, p)
    assertOpen(p, start, end)
    assertSeatsFree(targets, start, end, targets.map(b => b.id))
    for (const b of targets) {
      recordEvent(b, 'MODIFIED', ctx.auth.id, { oldStartAt: b.startAt, oldEndAt: b.endAt, newStartAt: new Date(start).toISOString(), newEndAt: new Date(end).toISOString() })
      b.startAt = new Date(start).toISOString()
      b.endAt = new Date(end).toISOString()
    }
    // Codes carry the old window; the user fetches new ones.
    revokeQr(targets)
    notify(targets, 'BOOKING_MODIFIED')
    scheduleReminders(targets)
    return groupResponse(targets[0]!, scope === 'booking' ? [targets[0]!.id] : undefined)
  })

  r.post('/bookings/:bookingId/extend', ['USER'], (ctx): BookingGroupResponse => {
    const { scope } = validate<{ scope: BookingScope }>(ctx.query, SCOPE)
    const targets = targetsOf(ctx.auth, ctx.params.bookingId, scope)
    const dto = validate<ExtendBookingDto>(ctx.body, { endAt: req(isISO8601) })
    const p = placeOfBooking(targets[0]!)
    if (!targets.every(b => isBookableSeat(b.seatId))) fail(409, 'One or more seats of this booking can no longer be booked')
    const end = ms(dto.endAt)
    for (const b of targets) {
      if (b.status !== 'PENDING' && b.status !== 'CHECKED_IN') fail(409, 'Only upcoming or checked-in bookings can be extended')
      if (Number.isNaN(end) || end <= ms(b.endAt)) fail(400, 'endAt must be after the current end')
      if (ms(b.endAt) <= Date.now()) fail(409, 'This booking has already ended')
      if (b.extensionCount >= p.policy.maxExtensions) fail(409, `A booking can be extended at most ${p.policy.maxExtensions} times`)
      const start = ms(b.startAt)
      assertAligned(start, end, p)
      assertDuration(start, end, p)
      assertWithinAdvance(start, p)
      assertOpen(p, start, end)
    }
    assertSeatsFree(targets, Math.min(...targets.map(b => ms(b.startAt))), end, targets.map(b => b.id))
    for (const b of targets) {
      recordEvent(b, 'EXTENDED', ctx.auth.id, { oldStartAt: b.startAt, oldEndAt: b.endAt, newStartAt: b.startAt, newEndAt: new Date(end).toISOString() })
      b.endAt = new Date(end).toISOString()
      b.extensionCount++
    }
    notify(targets, 'BOOKING_EXTENDED')
    scheduleReminders(targets)
    return groupResponse(targets[0]!, scope === 'booking' ? [targets[0]!.id] : undefined)
  }, 200)

  r.post('/bookings/:bookingId/cancel', ['USER'], (ctx): BookingGroupResponse => {
    const { scope } = validate<{ scope: BookingScope }>(ctx.query, SCOPE)
    const targets = targetsOf(ctx.auth, ctx.params.bookingId, scope)
    const dto = validate<{ reason?: string }>(ctx.body, { reason: opt(isString, maxLength(255)) })
    const p = placeOfBooking(targets[0]!)
    for (const b of targets) {
      if (b.status !== 'PENDING') fail(409, 'Only bookings that have not started can be cancelled')
      assertBeforeCutoff(b, p, 'cancelled')
    }
    cancelBookings(targets, ctx.auth.id, dto.reason ?? null)
    return groupResponse(targets[0]!, scope === 'booking' ? [targets[0]!.id] : undefined)
  }, 200)

  r.get('/bookings/:bookingId/qr-code', ['USER'], (ctx): QrCodesResponse => {
    const q = validate<{ purpose: QrPurpose, mode: QrMode }>(ctx.query, {
      purpose: { checks: [isIn(['CHECK_IN', 'CHECK_OUT'])], optional: true, default: 'CHECK_IN' },
      mode: { checks: [isIn(['GROUP', 'EACH'])], optional: true, default: 'GROUP' },
    })
    return issueQr(ctx.auth, ctx.params.bookingId, q.purpose, q.mode)
  })

  r.get('/bookings/:bookingId/check-in-status', ['USER', 'ADMIN'], (ctx): CheckInStatusResponse => {
    const id = uuidParam(ctx.params.bookingId)
    const b = db.bookings.find(x => x.id === id)
    // Users see their own bookings; staff any (404 rather than 403 to not leak ids).
    if (!b || (!isStaff(ctx.auth) && b.userId !== ctx.auth.id)) fail(404, 'Booking not found')
    const w = checkInWindow(b)
    const pol = placeOfBooking(b).policy
    const minutesRemaining = b.status === 'CHECKED_IN' ? Math.floor((ms(b.endAt) - Date.now()) / MINUTE) : null
    return {
      bookingId: b.id, status: b.status,
      checkInOpensAt: new Date(w.opensAt).toISOString(), checkInClosesAt: new Date(w.closesAt).toISOString(),
      checkedInAt: b.checkedInAt, checkedOutAt: b.checkedOutAt, minutesRemaining,
      nearlyTimedOut: minutesRemaining !== null && minutesRemaining <= pol.checkoutReminderMinutes,
    }
  })

  r.post('/check-in/scan', ['USER', 'ADMIN'], ctx => scan(ctx.auth, ctx.body, 'CHECK_IN'), 200)
  r.post('/check-out/scan', ['USER', 'ADMIN'], ctx => scan(ctx.auth, ctx.body, 'CHECK_OUT'), 200)

  // ── Admin ────────────────────────────────────────────────────────────────
  r.get('/admin/bookings', ['ADMIN'], (ctx): PageResponse<BookingResponse> => {
    const q = validate<BookingListQuery & { page: number, limit: number, userId?: string, seatId?: string }>(ctx.query, {
      ...LIST_QUERY, userId: opt(isUUID), seatId: opt(isUUID),
    })
    const rows = filterList(db.bookings, q).filter(b => (!q.userId || b.userId === q.userId) && (!q.seatId || b.seatId === q.seatId))
    return paginate(sortList(rows, q, { sortBy: 'startAt', order: 'DESC' }).map(toBooking), q.page, q.limit)
  })

  r.get('/admin/bookings/:bookingId', ['ADMIN'], (ctx): AdminBookingDetailResponse => {
    const b = adminBooking(ctx.params.bookingId)
    const events = db.events.filter(e => e.bookingId === b.id).sort((x, y) => x.createdAt.localeCompare(y.createdAt))
      .map(e => ({
        type: e.type, oldStartAt: e.oldStartAt, oldEndAt: e.oldEndAt, newStartAt: e.newStartAt, newEndAt: e.newEndAt,
        actorUserId: e.actorUserId, actorSystem: e.actorSystem, createdAt: e.createdAt,
      }))
    return { ...toBooking(b), events }
  })

  r.patch('/admin/bookings/:bookingId/status', ['ADMIN'], (ctx): BookingResponse => {
    const b = adminBooking(ctx.params.bookingId)
    const dto = validate<AdminUpdateBookingStatusDto>(ctx.body, {
      action: req(isIn(['CANCEL', 'RESOLVE_OVERDUE'])), reason: opt(isString, maxLength(255)),
    })
    if (dto.action === 'CANCEL') {
      // Any PENDING booking, no cutoff.
      assertTransition(b.status, 'CANCELLED')
      cancelBookings([b], ctx.auth.id, dto.reason ?? null)
    }
    else {
      if (b.status !== 'CHECKOUT_OVERDUE') fail(409, `Booking is ${b.status}, not CHECKOUT_OVERDUE`)
      applyCheckOut([b], ctx.auth.id, 'MANUAL', 'OVERDUE_RESOLVED')
    }
    return toBooking(b)
  })

  r.post('/admin/bookings/:bookingId/check-in', ['ADMIN'], (ctx): AttendanceResponse => {
    const b = adminBooking(ctx.params.bookingId)
    // Manual check-in: no QR and no time window (e.g. the member's phone is dead).
    assertTransition(b.status, 'CHECKED_IN')
    applyCheckIn([b], ctx.auth.id, 'MANUAL')
    return { action: 'CHECK_IN', bookings: [toBooking(b)] }
  }, 200)

  r.post('/admin/bookings/:bookingId/check-out', ['ADMIN'], (ctx): AttendanceResponse => {
    const b = adminBooking(ctx.params.bookingId)
    applyCheckOut([b], ctx.auth.id, 'MANUAL')
    return { action: 'CHECK_OUT', bookings: [toBooking(b)] }
  }, 200)
}
