/**
 * Booking side effects shared by several routes: events (booking_events),
 * alerts (notifications), QR revocation, the cancellations that admin place /
 * seat / account changes cause, availability, and the scheduled jobs
 * (src/jobs), which the mock runs lazily at the start of every request.
 */
import type { BookingStatus, NotificationType } from '#shared/types/api'
import { SEAT_HOLDING } from '#shared/domain'
import { MINUTE } from '#shared/utils/time'
import { db, ms, nowIso, placeOfBooking, uid } from './db'
import type { BookingEventRow, BookingRow, SeatRow } from './schema'

export function recordEvent(b: BookingRow, type: BookingEventRow['type'], actorUserId: string | null, ranges: Partial<BookingEventRow> = {}) {
  db.events.push({
    id: uid(), bookingId: b.id, type, oldStartAt: null, oldEndAt: null, newStartAt: null, newEndAt: null,
    actorUserId, actorSystem: actorUserId === null, createdAt: nowIso(), ...ranges,
  })
}

/** Telegram alert; one per multi-seat booking, keyed on its first booking. */
export function notify(bookings: BookingRow[], type: NotificationType, at = new Date()) {
  const b = bookings[0]
  if (!b) return
  db.notifications.push({
    id: uid(), userId: b.userId, bookingId: b.id, type, channel: 'TELEGRAM', status: 'PENDING',
    scheduledAt: at.toISOString(), sentAt: null, attempts: 0, lastError: null, createdAt: nowIso(),
  })
}

/** Pending alerts that no longer apply become SKIPPED. */
export function skipPending(bookings: BookingRow[], types?: NotificationType[]) {
  const ids = new Set(bookings.map(b => b.id))
  for (const n of db.notifications) {
    if (n.status === 'PENDING' && n.bookingId && ids.has(n.bookingId) && (!types || types.includes(n.type))) n.status = 'SKIPPED'
  }
}

/** LATE_CHECKIN at start + 5 min (until checked in), CHECKOUT_REMINDER at end − checkout_reminder_minutes. */
export function scheduleReminders(bookings: BookingRow[]) {
  const b = bookings[0]
  if (!b) return
  const pol = placeOfBooking(b).policy
  skipPending(bookings, ['LATE_CHECKIN', 'CHECKOUT_REMINDER'])
  if (b.status === 'PENDING') notify(bookings, 'LATE_CHECKIN', new Date(ms(b.startAt) + 5 * MINUTE))
  notify(bookings, 'CHECKOUT_REMINDER', new Date(ms(b.endAt) - pol.checkoutReminderMinutes * MINUTE))
}

export function revokeQr(bookings: BookingRow[], purpose?: 'CHECK_IN' | 'CHECK_OUT') {
  const ids = new Set(bookings.map(b => b.id))
  for (const q of db.qrTokens) {
    if (!q.usedAt && !q.revokedAt && (!purpose || q.purpose === purpose) && ids.has(q.bookingId)) q.revokedAt = nowIso()
  }
}

/** Cancels bookings with every side effect (BookingCancellationService). */
export function cancelBookings(rows: BookingRow[], actorUserId: string | null, reason: string | null) {
  for (const b of rows) {
    b.status = 'CANCELLED'
    b.cancelledAt = nowIso()
    b.cancelledBy = actorUserId
    b.cancelReason = reason
    recordEvent(b, 'CANCELLED', actorUserId)
  }
  const groups = new Map<string, BookingRow[]>()
  for (const b of rows) groups.set(b.groupId, [...(groups.get(b.groupId) ?? []), b])
  for (const g of groups.values()) {
    skipPending(g)
    revokeQr(g)
    notify(g, 'BOOKING_CANCELLED')
  }
}

/**
 * Admin place / seat / account changes that make a PENDING booking impossible
 * cancel it in the same transaction (cancelReason ADMIN_CANCELLED).
 */
export function cancelPendingFor(pred: (b: BookingRow) => boolean, actorUserId: string | null): number {
  const rows = db.bookings.filter(b => b.status === 'PENDING' && pred(b))
  cancelBookings(rows, actorUserId, null)
  return rows.length
}

/**
 * No seat-holding booking overlaps [start, end). A forgotten checkout keeps
 * the seat occupied now, until staff resolve it.
 */
export function seatFreeFor(seat: SeatRow, start: number, end: number, ignoreIds: string[] = []): boolean {
  const now = Date.now()
  return !db.bookings.some((b) => {
    if (b.seatId !== seat.id || !SEAT_HOLDING.includes(b.status) || ignoreIds.includes(b.id)) return false
    if (b.status === 'CHECKOUT_OVERDUE' && start <= now && end > now) return true
    return ms(b.startAt) < end && ms(b.endAt) > start
  })
}

export const isSeatInUse = (status: BookingStatus) => status === 'CHECKED_IN' || status === 'CHECKOUT_OVERDUE'

/**
 * The scheduled jobs: expire no-shows (start + grace, no_show_count + 1 once
 * per multi-seat booking), flag forgotten checkouts (end + overdue_alert_minutes),
 * deliver due alerts (SENT with Telegram linked, else SKIPPED) and, as a mock
 * convenience, complete Telegram links 5 s after they were requested.
 */
export function runJobs() {
  const now = Date.now()
  const expiredGroups = new Map<string, BookingRow[]>()
  for (const b of db.bookings) {
    const pol = placeOfBooking(b).policy
    if (b.status === 'PENDING' && now >= ms(b.startAt) + pol.checkinGraceMinutes * MINUTE) {
      b.status = 'EXPIRED'
      b.expiredAt = nowIso()
      recordEvent(b, 'EXPIRED', null)
      expiredGroups.set(b.groupId, [...(expiredGroups.get(b.groupId) ?? []), b])
    }
    else if (b.status === 'CHECKED_IN' && now >= ms(b.endAt) + pol.overdueAlertMinutes * MINUTE) {
      b.status = 'CHECKOUT_OVERDUE'
      recordEvent(b, 'OVERDUE', null)
      notify([b], 'FORGOTTEN_CHECKOUT')
    }
  }
  for (const g of expiredGroups.values()) {
    const u = db.users.find(x => x.id === g[0]!.userId)
    if (u) u.noShowCount++
    revokeQr(g)
    skipPending(g)
    notify(g, 'BOOKING_EXPIRED')
  }

  for (const c of db.telegramCodes.filter(x => now - ms(x.createdAt) >= 5000 && ms(x.expiresAt) > now)) {
    const u = db.users.find(x => x.id === c.userId)
    if (u && !db.telegram.some(t => t.userId === u.id)) {
      db.telegram.push({ userId: u.id, username: u.name.toLowerCase().replace(/[^a-z]+/g, '_'), linkedAt: nowIso() })
    }
  }
  db.telegramCodes = db.telegramCodes.filter(x => now - ms(x.createdAt) < 5000 && ms(x.expiresAt) > now)

  const linked = new Set(db.telegram.map(x => x.userId))
  for (const n of db.notifications) {
    if (n.status === 'PENDING' && ms(n.scheduledAt) <= now) {
      n.attempts++
      if (linked.has(n.userId)) {
        n.status = 'SENT'
        n.sentAt = nowIso()
      }
      else n.status = 'SKIPPED'
    }
  }
}
