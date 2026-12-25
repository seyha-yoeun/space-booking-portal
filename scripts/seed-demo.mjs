#!/usr/bin/env node
/**
 * Demo data for local development, created through the real API so every
 * record passes the backend's own rules (validation, slot alignment, limits).
 *
 *   node scripts/seed-demo.mjs
 *
 * Environment (defaults suit the local docker compose setup):
 *   SEED_API_URL      http://localhost:3000            space-booking-api origin
 *   SEED_MAILPIT_URL  http://localhost:8025            reads password-setup codes for new members
 *   SEED_ADMIN_EMAIL  superadmin@demo.local            a SUPER_ADMIN or ADMIN account
 *   SEED_ADMIN_PASSWORD SuperAdmin@12345
 *   SEED_MEMBER_PASSWORD User@12345                    password given to the members it creates
 *
 * What it does (safe to re-run: existing places and members are reused):
 *  - creates four places open 24 hours, with areas, seats and booking rules,
 *    and opens the seeded "Demo Library" 24 hours too, so booking works at any hour;
 *  - creates eight members (passwords set through the reset-code flow via Mailpit);
 *  - books seats around the current time as those members: checked in now,
 *    one completed, one cancelled, check-in open, and upcoming ones.
 * Overdue checkouts and no-shows then appear on their own as time passes.
 * Refuses to run against anything but localhost unless SEED_ALLOW_REMOTE=1.
 */
import { randomUUID } from 'node:crypto'

const API = (process.env.SEED_API_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const MAILPIT = (process.env.SEED_MAILPIT_URL ?? 'http://localhost:8025').replace(/\/$/, '')
const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'superadmin@demo.local'
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'SuperAdmin@12345'
const MEMBER_PASSWORD = process.env.SEED_MEMBER_PASSWORD ?? 'User@12345'

if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API) && process.env.SEED_ALLOW_REMOTE !== '1') {
  console.error(`Refusing to seed ${API}: demo data is for local development (set SEED_ALLOW_REMOTE=1 to override).`)
  process.exit(1)
}

const MINUTE = 60_000
const sleep = ms => new Promise(r => setTimeout(r, ms))
const TZ = 'Asia/Phnom_Penh'
const ALL_DAY = [0, 1, 2, 3, 4, 5, 6].map(weekday => ({ weekday, openTime: '00:00', closeTime: '00:00', closesNextDay: true }))
const POLICY = {
  slotMinutes: 15, minMinutes: 30, maxMinutes: 240, maxAdvanceDays: 7, maxActivePerUser: 2,
  maxExtensions: 2, modifyCutoffMinutes: 15, checkinGraceMinutes: 15, checkoutReminderMinutes: 15, overdueAlertMinutes: 15,
}

const PLACES = [
  {
    name: 'Daun Penh Central Library', type: 'LIBRARY', address: 'Street 92, Wat Phnom, Daun Penh',
    description: 'City library with silent study rooms and river-facing carrels. Open around the clock during exam season.',
    lat: 11.5763, lng: 104.9226,
    areas: [
      { name: 'Quiet reading room', floor: '1', description: 'Silent study, no calls', prefix: 'Q', count: 12, features: i => ({ power: i % 2 === 0, lamp: true }), maintenance: [7] },
      { name: 'Group study', floor: '2', description: 'Low voices welcome', prefix: 'G', count: 8, features: i => ({ power: true, seats: i <= 4 ? 4 : 2 }) },
      { name: 'Window carrels', floor: '2', description: 'Single desks facing the river', prefix: 'W', count: 6, features: () => ({ power: true, window: true }) },
    ],
  },
  {
    name: 'Orussey Night Desk', type: 'COWORKING', address: 'Street 182, Orussey Market, 7 Makara',
    description: 'A 24-hour study and work space near Orussey Market.',
    lat: 11.5640, lng: 104.9160,
    areas: [
      { name: 'Main hall', floor: '1', description: 'Open desks, quiet conversation', prefix: 'N', count: 12, features: i => ({ power: true, monitor: i <= 4 }) },
      { name: 'Silent room', floor: '1', description: 'Phones off', prefix: 'S', count: 6, features: () => ({ power: true, lamp: true }) },
    ],
  },
  {
    name: 'Street 240 Study Café', type: 'CAFE', address: 'Street 240, Chey Chumneah, Daun Penh',
    description: 'Coffee, garden seating and long tables.',
    lat: 11.5655, lng: 104.9289,
    areas: [
      { name: 'Counter', floor: 'G', description: 'Bar seating by the window', prefix: 'C', count: 6, features: i => ({ power: i <= 3, window: true }) },
      { name: 'Garden', floor: 'G', description: 'Shaded tables outside', prefix: 'M', count: 4, features: () => ({ seats: 4 }) },
    ],
  },
  {
    name: 'Monivong Coworking Loft', type: 'COWORKING', address: 'Monivong Blvd 128, 3rd floor, Prampi Makara',
    description: 'Hot desks and phone booths with fast Wi-Fi.',
    lat: 11.5621, lng: 104.9198,
    areas: [
      { name: 'Hot desks', floor: '3', description: 'First come, first served', prefix: 'D', count: 10, features: i => ({ power: true, monitor: i % 3 === 0, desk: i > 8 ? 'large' : undefined }) },
      { name: 'Phone booths', floor: '3', description: 'Enclosed, for calls', prefix: 'P', count: 3, features: () => ({ power: true, enclosed: true }) },
    ],
  },
]

const MEMBERS = [
  ['Sokunthea Ly', 'sokunthea@demo.local'], ['Visal Chhun', 'visal@demo.local'], ['Chenda Kim', 'chenda@demo.local'],
  ['Arjun Mehta', 'arjun@demo.local'], ['Hannah Becker', 'hannah@demo.local'], ['Kanha Ouk', 'kanha@demo.local'],
  ['Lucas Ferreira', 'lucas@demo.local'], ['Nary Prak', 'nary@demo.local'],
]

// ── HTTP ────────────────────────────────────────────────────────────────────
class ApiError extends Error {
  constructor(status, body) {
    super(`${status} ${Array.isArray(body?.message) ? body.message.join('; ') : body?.message ?? ''}`)
    this.status = status
  }
}

async function call(method, path, { token, body, query, headers } = {}, attempt = 0) {
  const url = new URL(`${API}/api/v1${path}`)
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v))
  const res = await fetch(url, {
    method,
    headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  })
  // The auth routes are rate limited (e.g. 10 logins a minute per IP): wait it out and retry.
  if (res.status === 429 && attempt < 6) {
    const wait = Math.max(...['retry-after', 'retry-after-ip', 'retry-after-account'].map(h => Number(res.headers.get(h)) || 0), 10)
    console.log(`    (rate limited on ${path}, waiting ${wait} s)`)
    await sleep(wait * 1000)
    return call(method, path, { token, body, query, headers }, attempt + 1)
  }
  const text = await res.text()
  const data = text ? JSON.parse(text) : undefined
  if (!res.ok) throw new ApiError(res.status, data)
  return data
}

async function login(email, password) {
  return (await call('POST', '/auth/login', { body: { email, password } })).accessToken
}

async function allPages(path, token, query = {}) {
  const items = []
  for (let page = 1; ; page++) {
    const res = await call('GET', path, { token, query: { ...query, page, limit: 100 } })
    items.push(...res.items)
    if (items.length >= res.total || res.items.length === 0) return items
  }
}

// ── Places ──────────────────────────────────────────────────────────────────
async function findPlace(name) {
  const res = await call('GET', '/places', { query: { search: name, limit: 100 } })
  return res.items.find(p => p.name === name)
}

async function ensurePlace(spec, token) {
  let place = await findPlace(spec.name)
  if (place) {
    await call('PATCH', `/admin/places/${place.id}`, { token, body: { openingHours: ALL_DAY, bookingPolicy: POLICY } })
    console.log(`  · ${spec.name}: exists, opened 24 hours`)
  }
  else {
    place = await call('POST', '/admin/places', {
      token,
      body: { name: spec.name, type: spec.type, address: spec.address, description: spec.description, lat: spec.lat, lng: spec.lng, timezone: TZ, isActive: true, openingHours: ALL_DAY, bookingPolicy: POLICY },
    })
    console.log(`  + ${spec.name}`)
  }
  const areas = await allPages(`/places/${place.id}/areas`, token)
  const seats = await allPages(`/places/${place.id}/seats`, token)
  for (const a of spec.areas) {
    const area = areas.find(x => x.name === a.name)
      ?? await call('POST', `/admin/places/${place.id}/areas`, { token, body: { name: a.name, floor: a.floor, description: a.description } })
    for (let i = 1; i <= a.count; i++) {
      const label = `${a.prefix}${i}`
      if (seats.some(s => s.label === label)) continue
      const features = Object.fromEntries(Object.entries(a.features(i)).filter(([, v]) => v !== undefined))
      const seat = await call('POST', `/admin/places/${place.id}/seats`, { token, body: { label, areaId: area.id, features } })
      if (a.maintenance?.includes(i)) await call('PATCH', `/admin/seats/${seat.id}/status`, { token, body: { status: 'MAINTENANCE' } })
    }
  }
  return place
}

// ── Members ─────────────────────────────────────────────────────────────────
async function latestCode(email, after) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}&limit=5`).then(r => r.json())
    const msg = (res.messages ?? []).find(m => new Date(m.Created).getTime() >= after)
    if (msg) {
      const full = await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`).then(r => r.json())
      const code = /\b(\d{6})\b/.exec(full.Text ?? '')?.[1]
      if (code) return code
    }
    await sleep(500)
  }
  throw new Error(`No code for ${email} in Mailpit (${MAILPIT})`)
}

async function ensureMember(name, email, token) {
  try {
    return await login(email, MEMBER_PASSWORD)
  }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e
  }
  const started = Date.now() - 1000
  try {
    await call('POST', '/admin/users', { token, body: { name, email, role: 'USER' } })
  }
  catch (e) {
    if (!(e instanceof ApiError) || e.status !== 409) throw e
    await call('POST', '/auth/forgot-password', { body: { email } })
  }
  const otp = await latestCode(email, started)
  await call('POST', '/auth/reset-password', { body: { email, otp, newPassword: MEMBER_PASSWORD } })
  console.log(`  + ${name} <${email}>`)
  return login(email, MEMBER_PASSWORD)
}

// ── Bookings ────────────────────────────────────────────────────────────────
const nextSlot = (from = Date.now(), slot = 15) => Math.ceil(from / (slot * MINUTE)) * slot * MINUTE

async function freeSeats(placeId, start, end, count) {
  const res = await call('GET', '/seats/available', { query: { placeId, startAt: new Date(start).toISOString(), endAt: new Date(end).toISOString(), limit: 100 } })
  return res.items.slice(0, count).map(s => s.id)
}

async function book(token, placeId, startMs, minutes, seatCount = 1) {
  const endMs = startMs + minutes * MINUTE
  const seatIds = await freeSeats(placeId, startMs, endMs, seatCount)
  if (seatIds.length < seatCount) throw new Error('not enough free seats')
  const group = await call('POST', '/bookings', {
    token,
    headers: { 'idempotency-key': randomUUID() },
    body: { seatIds, startAt: new Date(startMs).toISOString(), endAt: new Date(endMs).toISOString() },
  })
  return group.bookings[0]
}

async function scan(kind, bookingId, memberToken, staffToken) {
  const purpose = kind === 'in' ? 'CHECK_IN' : 'CHECK_OUT'
  const qr = await call('GET', `/bookings/${bookingId}/qr-code`, { token: memberToken, query: { purpose, mode: 'GROUP' } })
  await call('POST', kind === 'in' ? '/check-in/scan' : '/check-out/scan', { token: staffToken, body: { qr: qr.codes[0].payload } })
}

async function step(label, fn) {
  try {
    await fn()
    console.log(`  ✓ ${label}`)
  }
  catch (e) {
    console.log(`  – ${label}: skipped (${e.message})`)
  }
}

// ── Run ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log(`Seeding ${API}`)
  const staff = await login(ADMIN_EMAIL, ADMIN_PASSWORD)

  console.log('Places')
  const places = {}
  for (const spec of PLACES) places[spec.name] = await ensurePlace(spec, staff)
  const demo = await findPlace('Demo Library')
  if (demo) {
    await call('PATCH', `/admin/places/${demo.id}`, { token: staff, body: { openingHours: ALL_DAY } })
    console.log('  · Demo Library: opened 24 hours')
  }

  console.log('Members')
  const members = []
  for (const [name, email] of MEMBERS) members.push({ name, token: await ensureMember(name, email, staff) })
  const dara = { name: 'Demo User', token: await login('user@demo.local', 'User@12345') }

  const now = nextSlot()
  const night = places['Orussey Night Desk'].id
  const library = places['Daun Penh Central Library'].id
  const cafe = places['Street 240 Study Café'].id
  const loft = places['Monivong Coworking Loft'].id
  const [sokunthea, visal, chenda, arjun, hannah, kanha, lucas, nary] = members

  console.log('Bookings')
  // Checked in now (the next slot starts within 15 minutes, so check-in is open).
  for (const [m, place, minutes] of [[sokunthea, library, 120], [chenda, night, 90], [arjun, night, 180], [kanha, loft, 120]]) {
    await step(`${m.name} checked in`, async () => scan('in', (await book(m.token, place, now, minutes)).id, m.token, staff))
  }
  // A short one that will turn into an overdue checkout if nobody checks out.
  await step(`${visal.name} checked in for 30 min (overdue later)`, async () => scan('in', (await book(visal.token, night, now, 30)).id, visal.token, staff))
  // Completed: in and out.
  await step(`${lucas.name} completed`, async () => {
    const b = await book(lucas.token, cafe, now, 60)
    await scan('in', b.id, lucas.token, staff)
    await scan('out', b.id, lucas.token, staff)
  })
  // Reserved, check-in open now, not checked in (becomes a no-show after the grace period).
  await step(`${hannah.name} reserved, check-in open`, () => book(hannah.token, night, now, 120))
  await step(`${dara.name} reserved, check-in open (2 seats)`, () => book(dara.token, library, now, 120, 2))
  // Cancelled.
  await step(`${nary.name} cancelled`, async () => {
    const b = await book(nary.token, cafe, now + 60 * MINUTE, 60)
    await call('POST', `/bookings/${b.id}/cancel`, { token: nary.token, body: { reason: 'Plans changed' } })
  })
  // Upcoming.
  for (const [m, place, hoursAhead, minutes, seats] of [
    [nary, library, 3, 120, 1], [chenda, library, 26, 180, 1], [hannah, cafe, 9, 90, 1],
    [lucas, loft, 30, 240, 1], [dara, night, 27, 120, 1], [arjun, library, 50, 120, 2],
  ]) {
    await step(`${m.name} upcoming in ${hoursAhead} h`, () => book(m.token, place, nextSlot(Date.now() + hoursAhead * 60 * MINUTE), minutes, seats))
  }

  console.log(`Done. Members sign in with ${MEMBER_PASSWORD}; staff with ${ADMIN_EMAIL}.`)
}

main().catch((e) => {
  console.error(`Seeding failed: ${e.message}`)
  process.exit(1)
})
