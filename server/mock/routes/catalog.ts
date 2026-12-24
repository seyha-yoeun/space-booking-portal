/**
 * Places, areas, seats and availability: src/places, src/areas, src/seats and
 * bookings' SeatAvailabilityService. Public reads only show active places.
 */
import type {
  AreaQuery, AreaResponse, AvailableSeatPageResponse, AvailableSeatsQuery, CreateAreaDto, CreatePlaceDto, CreateSeatDto,
  PageResponse, PlaceDetailResponse, PlaceQuery, PlaceResponse, SeatAvailabilityQuery, SeatAvailabilityResponse,
  SeatQuery, SeatResponse, UpdateAreaDto, UpdatePlaceDto, UpdateSeatDto, UpdateSeatStatusDto,
} from '#shared/types/api'
import { DEFAULT_POLICY, SEAT_HOLDING, SEAT_STATUSES } from '#shared/domain'
import { isOpenFor, MINUTE } from '#shared/utils/time'
import { cancelPendingFor, isSeatInUse, seatFreeFor } from '../bookings-core'
import {
  db, findSeat, ms, naturalLabel, nowIso, paginate, placeOfSeat, requirePlace, resolveOrder, sortRows,
  toArea, toPlace, toPlaceDetail, toSeat, uid, visibleSeats,
} from '../db'
import { fail } from '../http'
import type { Router } from '../router'
import type { PlaceRow, SeatRow } from '../schema'
import {
  arrayMaxSize, arrayUnique, custom, isArray, isBoolean, isIn, isInt, isISO8601, isNumber, isString, isUUID,
  length, matches, max, maxLength, min, nested, nestedEach, opt, optNull, PAGINATION, req, sortable, trim, uuidParam, validate,
} from '../validate'
import type { Check, Field, Schema } from '../validate'

const PLACE_TYPES = ['LIBRARY', 'CAFE', 'COWORKING', 'OTHER']
const TIME = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
const NO_CONTROL_CHARS = /^\P{Cc}*$/u
const MAX_WINDOW_DAYS = 31

// ── DTO schemas ────────────────────────────────────────────────────────────
const normalizeTime = (t: unknown) => (typeof t === 'string' && t.length === 5 ? `${t}:00` : t)
const OPENING_HOUR: Schema = {
  weekday: req(isInt, min(0), max(6)),
  openTime: { checks: [matches(TIME, '$property must be a time in HH:mm or HH:mm:ss (00:00-23:59)')], transform: normalizeTime },
  closeTime: { checks: [matches(TIME, '$property must be a time in HH:mm or HH:mm:ss (00:00-23:59)')], transform: normalizeTime },
  closesNextDay: { checks: [isBoolean], optional: true, default: false },
}
const validCloseTimes: Check = (v) => {
  if (!Array.isArray(v)) return null
  const bad = v.some((h: { openTime?: string, closeTime?: string, closesNextDay?: boolean }) =>
    typeof h?.openTime === 'string' && typeof h.closeTime === 'string'
    && (h.closesNextDay ? h.closeTime > h.openTime : h.openTime >= h.closeTime))
  return bad ? 'closeTime must be after openTime, or at/before openTime when closesNextDay is true' : null
}
const isCalendarDate = custom((v) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const d = new Date(`${v}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v
}, '$property must be a valid date in YYYY-MM-DD')
const CLOSURE: Schema = { date: req(isCalendarDate), reason: { checks: [isString, maxLength(255)], optional: true, transform: trim } }
const policyField = (lo: number, hi: number): Field => opt(isInt, min(lo), max(hi))
const POLICY: Schema = {
  checkinGraceMinutes: policyField(0, 240), checkoutReminderMinutes: policyField(0, 240), overdueAlertMinutes: policyField(0, 240),
  minMinutes: policyField(1, 1440), maxMinutes: policyField(1, 1440), slotMinutes: policyField(1, 240),
  maxAdvanceDays: policyField(0, 365), maxActivePerUser: policyField(1, 20), maxExtensions: policyField(0, 10),
  modifyCutoffMinutes: policyField(0, 1440),
}
const isTimeZone = custom((v) => {
  if (typeof v !== 'string' || !/^[A-Z][\w+\-/]*$/i.test(v)) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: v })
    return true
  }
  catch {
    return false
  }
}, '$property must be an IANA time zone name, e.g. Asia/Phnom_Penh')
const placeFields = (create: boolean): Schema => {
  const f = (checks: Check[], clearable = false): Field => (create
    ? { checks, optional: true, transform: trim }
    : { checks, optional: true, nullable: clearable, transform: trim })
  return {
    name: create ? { checks: [isString, length(1, 150)], transform: trim } : f([isString, length(1, 150)]),
    type: create ? req(isIn(PLACE_TYPES)) : opt(isIn(PLACE_TYPES)),
    description: f([isString, maxLength(2000)], true),
    address: create ? { checks: [isString, length(1, 255)], transform: trim } : f([isString, length(1, 255)]),
    lat: create ? opt(isNumber, min(-90), max(90)) : optNull(isNumber, min(-90), max(90)),
    lng: create ? opt(isNumber, min(-180), max(180)) : optNull(isNumber, min(-180), max(180)),
    timezone: opt(isTimeZone),
    isActive: opt(isBoolean),
    openingHours: opt(isArray, arrayMaxSize(7), arrayUnique(h => (h as { weekday?: number })?.weekday, 'openingHours must not repeat a weekday'), nestedEach(OPENING_HOUR), validCloseTimes),
    closures: opt(isArray, arrayMaxSize(366), arrayUnique(c => (c as { date?: string })?.date, 'closures must not repeat a date'), nestedEach(CLOSURE)),
    bookingPolicy: opt(nested(POLICY)),
  }
}
const AREA_FIELDS = (create: boolean): Schema => ({
  name: create ? { checks: [isString, length(1, 100)], transform: trim } : { checks: [isString, length(1, 100)], optional: true, transform: trim },
  floor: { checks: [isString, length(1, 30)], optional: true, nullable: !create, transform: trim },
  description: { checks: [isString, length(0, 2000)], optional: true, nullable: !create },
  isActive: opt(isBoolean),
})
const isSeatFeatures = custom((v) => {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  const entries = Object.entries(v)
  return entries.length <= 20 && entries.every(([k, x]) => k.length >= 1 && k.length <= 30
    && (typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x)) || (typeof x === 'string' && x.length <= 50)))
}, 'features must be a flat object (max 20 keys, key 1..30 chars, values boolean, number or string <= 50 chars)')
const SEAT_LABEL: Field = { checks: [isString, length(1, 30), matches(NO_CONTROL_CHARS, 'label must not contain control characters')], transform: trim }
const SEAT_QUERY: Schema = {
  ...sortable(['label', 'createdAt']),
  placeId: opt(isUUID), areaId: opt(isUUID), status: opt(isIn(SEAT_STATUSES)),
  search: { checks: [isString, length(1, 30)], optional: true, transform: trim },
}

// ── Helpers ────────────────────────────────────────────────────────────────
const byName = (by: string) => (x: { name: string, createdAt: string }) => (by === 'createdAt' ? x.createdAt : x.name.toLowerCase())

function assertNotPartnerManaged(p: PlaceRow) {
  if (p.externalSystem) fail(409, `Managed by the ${p.externalSystem} system; change it there`)
}

function parseWindow(startAt: string, endAt: string) {
  const start = ms(startAt)
  const end = ms(endAt)
  if (Number.isNaN(start) || Number.isNaN(end)) fail(400, 'startAt and endAt must be valid dates')
  if (end <= start) fail(400, 'endAt must be after startAt')
  if (end - start > MAX_WINDOW_DAYS * 24 * 60 * MINUTE) fail(400, `The window can be at most ${MAX_WINDOW_DAYS} days`)
  return { start, end }
}

function seatPage(q: SeatQuery & { page: number, limit: number }, defaultByPlace: boolean): PageResponse<SeatResponse> {
  const s = q.search?.toLowerCase()
  const rows = visibleSeats().filter(x =>
    (!q.placeId || x.placeId === q.placeId) && (!q.areaId || x.areaId === q.areaId)
    && (!q.status || x.status === q.status) && (!s || x.label.toLowerCase().includes(s)))
  const { by, order } = resolveOrder(q.sortBy, q.order, { sortBy: 'label', order: 'ASC' })
  // /seats without sortBy: place, then label.
  const key = (x: SeatRow) => by === 'createdAt' ? x.createdAt : `${defaultByPlace && !q.sortBy ? x.placeId : ''}${naturalLabel(x.label)}`
  return paginate(sortRows(rows, key, order).map(toSeat), q.page, q.limit)
}

function requireSeatForAdmin(seatId: string | undefined): SeatRow {
  const s = findSeat(uuidParam(seatId))
  if (!s || placeOfSeat(s).deletedAt) fail(404, 'Seat not found')
  return s
}

function assertLabelFree(placeId: string, label: string, except?: string) {
  if (db.seats.some(s => s.placeId === placeId && !s.deletedAt && s.id !== except && s.label.toLowerCase() === label.toLowerCase()))
    fail(409, 'Seat label already exists in this place')
}

function assertAreaInPlace(placeId: string, areaId: string | null | undefined) {
  if (areaId && !db.areas.some(a => a.id === areaId && a.placeId === placeId && !a.deletedAt))
    fail(400, 'areaId does not belong to this place')
}

function assertAreaNameFree(placeId: string, name: string, except?: string) {
  if (db.areas.some(a => a.placeId === placeId && !a.deletedAt && a.id !== except && a.name.toLowerCase() === name.toLowerCase()))
    fail(409, 'Area name already exists in this place')
}

function assertPolicy(p: { minMinutes: number, maxMinutes: number }) {
  if (p.minMinutes > p.maxMinutes) fail(400, 'bookingPolicy.maxMinutes must be greater than or equal to minMinutes')
}

export function registerCatalogRoutes(r: Router) {
  // ── Public ───────────────────────────────────────────────────────────────
  r.get('/places', 'public', (ctx): PageResponse<PlaceResponse> => {
    const q = validate<PlaceQuery & { page: number, limit: number }>(ctx.query, {
      ...sortable(['name', 'createdAt']), type: opt(isIn(PLACE_TYPES)),
      search: { checks: [isString, length(1, 100)], optional: true, transform: trim },
    })
    const s = q.search?.toLowerCase()
    const rows = db.places.filter(p => !p.deletedAt && p.isActive && (!q.type || p.type === q.type) && (!s || p.name.toLowerCase().includes(s)))
    const { by, order } = resolveOrder(q.sortBy, q.order, { sortBy: 'name', order: 'ASC' })
    return paginate(sortRows(rows, byName(by), order).map(toPlace), q.page, q.limit)
  })

  r.get('/places/:placeId', 'public', (ctx): PlaceDetailResponse => {
    validate(ctx.query, {})
    return toPlaceDetail(requirePlace(uuidParam(ctx.params.placeId), true))
  })

  r.get('/places/:placeId/areas', 'public', (ctx): PageResponse<AreaResponse> => {
    const placeId = uuidParam(ctx.params.placeId)
    const q = validate<AreaQuery & { page: number, limit: number }>(ctx.query, sortable(['name', 'createdAt']))
    requirePlace(placeId, true)
    const { by, order } = resolveOrder(q.sortBy, q.order, { sortBy: 'name', order: 'ASC' })
    const rows = db.areas.filter(a => a.placeId === placeId && !a.deletedAt && a.isActive)
    return paginate(sortRows(rows, byName(by), order).map(toArea), q.page, q.limit)
  })

  r.get('/places/:placeId/seats', 'public', (ctx) => {
    const placeId = uuidParam(ctx.params.placeId)
    const { placeId: _omit, ...schema } = SEAT_QUERY
    const q = validate<SeatQuery & { page: number, limit: number }>(ctx.query, schema)
    requirePlace(placeId, true)
    return seatPage({ ...q, placeId }, false)
  })

  r.get('/seats', 'public', ctx => seatPage(validate(ctx.query, SEAT_QUERY), true))

  r.get('/seats/available', 'public', (ctx): AvailableSeatPageResponse => {
    const q = validate<AvailableSeatsQuery & { page: number, limit: number }>(ctx.query, {
      ...PAGINATION, placeId: req(isUUID), areaId: opt(isUUID), startAt: req(isISO8601), endAt: req(isISO8601),
    })
    const { start, end } = parseWindow(q.startAt, q.endAt)
    const p = requirePlace(q.placeId, true)
    if (!isOpenFor(p.openingHours, p.closures, p.timezone, new Date(start), new Date(end))) {
      return { items: [], page: q.page, limit: q.limit, total: 0, placeOpen: false }
    }
    const rows = visibleSeats().filter(s => s.placeId === p.id && s.status === 'ACTIVE' && (!q.areaId || s.areaId === q.areaId) && seatFreeFor(s, start, end))
    return { ...paginate(sortRows(rows, s => naturalLabel(s.label), 'ASC').map(toSeat), q.page, q.limit), placeOpen: true }
  })

  r.get('/seats/:seatId/availability', 'public', (ctx): SeatAvailabilityResponse => {
    const seatId = uuidParam(ctx.params.seatId)
    const q = validate<SeatAvailabilityQuery>(ctx.query, { startAt: req(isISO8601), endAt: req(isISO8601) })
    const seat = visibleSeats().find(x => x.id === seatId)
    if (!seat) fail(404, 'Seat not found')
    const { start, end } = parseWindow(q.startAt, q.endAt)
    const p = placeOfSeat(seat)
    const now = Date.now()
    const placeOpen = isOpenFor(p.openingHours, p.closures, p.timezone, new Date(start), new Date(end))
    const holding = db.bookings.filter(b => b.seatId === seat.id && SEAT_HOLDING.includes(b.status))
    const busy = holding.filter(b => ms(b.startAt) < end && ms(b.endAt) > start)
      .map(b => ({ startAt: b.startAt, endAt: b.endAt })).sort((a, b) => a.startAt.localeCompare(b.startAt))
    const occupiedNow = holding.some(b => b.status === 'CHECKOUT_OVERDUE' || (b.status === 'CHECKED_IN' && ms(b.startAt) <= now))
    const bookable = seat.status === 'ACTIVE' && p.isActive
    const windowIncludesNow = start <= now && now < end
    return {
      seatId: seat.id, placeId: p.id, startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString(),
      available: bookable && placeOpen && busy.length === 0 && !(occupiedNow && windowIncludesNow),
      bookable, placeOpen, occupiedNow, busy,
    }
  })

  r.get('/seats/:seatId', 'public', (ctx): SeatResponse => {
    const seatId = uuidParam(ctx.params.seatId)
    const s = visibleSeats().find(x => x.id === seatId)
    if (!s) fail(404, 'Seat not found')
    return toSeat(s)
  })

  // ── Admin: places ────────────────────────────────────────────────────────
  r.post('/admin/places', ['ADMIN'], (ctx): PlaceDetailResponse => {
    const dto = validate<CreatePlaceDto>(ctx.body, placeFields(true))
    const policy = { ...DEFAULT_POLICY, ...dto.bookingPolicy }
    assertPolicy(policy)
    const t = nowIso()
    const p: PlaceRow = {
      id: uid(), name: dto.name, type: dto.type, description: dto.description ?? null, address: dto.address,
      lat: dto.lat ?? null, lng: dto.lng ?? null, timezone: dto.timezone ?? 'Asia/Phnom_Penh', isActive: dto.isActive ?? true,
      createdAt: t, updatedAt: t, deletedAt: null, openingHours: dto.openingHours ?? [], closures: (dto.closures ?? []).map(c => ({ date: c.date, reason: c.reason ?? null })),
      policy, externalSystem: null, externalId: null,
    }
    db.places.push(p)
    return toPlaceDetail(p)
  })

  r.patch('/admin/places/:placeId', ['ADMIN'], (ctx): PlaceDetailResponse => {
    const p = requirePlace(uuidParam(ctx.params.placeId))
    const dto = validate<UpdatePlaceDto>(ctx.body, placeFields(false))
    const { bookingPolicy, closures, ...fields } = dto
    // The partner owns these fields; our admins keep isActive and the policy.
    const partnerFields = ['name', 'type', 'description', 'address', 'lat', 'lng', 'timezone', 'openingHours', 'closures'] as const
    if (p.externalSystem && partnerFields.some(f => dto[f] !== undefined)) assertNotPartnerManaged(p)
    const policy = { ...p.policy, ...bookingPolicy }
    assertPolicy(policy)
    const wasActive = p.isActive
    Object.assign(p, fields, { policy, updatedAt: nowIso() })
    if (closures) p.closures = closures.map(c => ({ date: c.date, reason: c.reason ?? null }))
    const seatsHere = (seatId: string) => db.seats.find(s => s.id === seatId)!.placeId === p.id
    if (wasActive && !p.isActive) cancelPendingFor(b => seatsHere(b.seatId), ctx.auth.id)
    if (p.isActive && (dto.openingHours || closures)) {
      cancelPendingFor(b => seatsHere(b.seatId) && !isOpenFor(p.openingHours, p.closures, p.timezone, b.startAt, b.endAt), ctx.auth.id)
    }
    return toPlaceDetail(p)
  })

  r.delete('/admin/places/:placeId', ['ADMIN'], (ctx) => {
    const p = requirePlace(uuidParam(ctx.params.placeId))
    assertNotPartnerManaged(p)
    p.deletedAt = nowIso()
    cancelPendingFor(b => db.seats.find(s => s.id === b.seatId)!.placeId === p.id, ctx.auth.id)
  }, 204)

  // ── Admin: areas ─────────────────────────────────────────────────────────
  const requireArea = (areaId: string | undefined) => {
    const a = db.areas.find(x => x.id === uuidParam(areaId) && !x.deletedAt)
    if (!a) fail(404, 'Area not found')
    return a
  }

  r.post('/admin/places/:placeId/areas', ['ADMIN'], (ctx): AreaResponse => {
    const p = requirePlace(uuidParam(ctx.params.placeId))
    const dto = validate<CreateAreaDto>(ctx.body, AREA_FIELDS(true))
    assertNotPartnerManaged(p)
    assertAreaNameFree(p.id, dto.name)
    const t = nowIso()
    const a = { id: uid(), placeId: p.id, name: dto.name, floor: dto.floor ?? null, description: dto.description ?? null, isActive: dto.isActive ?? true, createdAt: t, updatedAt: t, deletedAt: null }
    db.areas.push(a)
    return toArea(a)
  })

  r.patch('/admin/areas/:areaId', ['ADMIN'], (ctx): AreaResponse => {
    const a = requireArea(ctx.params.areaId)
    const dto = validate<UpdateAreaDto>(ctx.body, AREA_FIELDS(false))
    assertNotPartnerManaged(requirePlace(a.placeId))
    if (dto.name) assertAreaNameFree(a.placeId, dto.name, a.id)
    Object.assign(a, dto, { updatedAt: nowIso() })
    return toArea(a)
  })

  r.delete('/admin/areas/:areaId', ['ADMIN'], (ctx) => {
    const a = requireArea(ctx.params.areaId)
    assertNotPartnerManaged(requirePlace(a.placeId))
    if (db.seats.some(s => s.areaId === a.id && !s.deletedAt)) fail(409, 'Area still has seats; move or delete them first')
    a.deletedAt = nowIso()
  }, 204)

  // ── Admin: seats ─────────────────────────────────────────────────────────
  r.post('/admin/places/:placeId/seats', ['ADMIN'], (ctx): SeatResponse => {
    const p = requirePlace(uuidParam(ctx.params.placeId))
    const dto = validate<CreateSeatDto>(ctx.body, { label: SEAT_LABEL, areaId: opt(isUUID), features: opt(isSeatFeatures) })
    assertNotPartnerManaged(p)
    assertAreaInPlace(p.id, dto.areaId)
    assertLabelFree(p.id, dto.label)
    const t = nowIso()
    const s: SeatRow = { id: uid(), placeId: p.id, areaId: dto.areaId ?? null, label: dto.label, features: dto.features ?? {}, status: 'ACTIVE', createdAt: t, updatedAt: t, deletedAt: null }
    db.seats.push(s)
    return toSeat(s)
  })

  r.patch('/admin/seats/:seatId', ['ADMIN'], (ctx): SeatResponse => {
    const s = requireSeatForAdmin(ctx.params.seatId)
    const dto = validate<UpdateSeatDto>(ctx.body, {
      label: { ...SEAT_LABEL, optional: true }, areaId: optNull(isUUID), features: opt(isSeatFeatures),
    })
    assertNotPartnerManaged(placeOfSeat(s))
    assertAreaInPlace(s.placeId, dto.areaId)
    if (dto.label) assertLabelFree(s.placeId, dto.label, s.id)
    Object.assign(s, dto, { updatedAt: nowIso() })
    return toSeat(s)
  })

  r.patch('/admin/seats/:seatId/status', ['ADMIN'], (ctx): SeatResponse => {
    const s = requireSeatForAdmin(ctx.params.seatId)
    const dto = validate<UpdateSeatStatusDto>(ctx.body, { status: req(isIn(SEAT_STATUSES)) })
    assertNotPartnerManaged(placeOfSeat(s))
    s.status = dto.status
    s.updatedAt = nowIso()
    // MAINTENANCE / UNAVAILABLE cancel the seat's PENDING bookings; CHECKED_IN ones stay.
    if (dto.status !== 'ACTIVE') cancelPendingFor(b => b.seatId === s.id, ctx.auth.id)
    return toSeat(s)
  })

  r.delete('/admin/seats/:seatId', ['ADMIN'], (ctx) => {
    const s = requireSeatForAdmin(ctx.params.seatId)
    assertNotPartnerManaged(placeOfSeat(s))
    if (db.bookings.some(b => b.seatId === s.id && isSeatInUse(b.status))) fail(409, 'Seat still has active bookings; cancel or complete them first')
    s.deletedAt = nowIso()
    cancelPendingFor(b => b.seatId === s.id, ctx.auth.id)
  }, 204)
}
