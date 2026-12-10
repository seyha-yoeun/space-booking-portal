/** Member bookings and QR attendance (USER), src/bookings/controllers/{bookings,attendance}.controller.ts. */
import type {
  AttendanceResponse, BookingGroupResponse, BookingListQuery, BookingResponse, BookingScope, CheckInStatusResponse,
  CreateBookingDto, ModifyBookingDto, MyBookingsQuery, PageResponse, QrCodesResponse, QrMode, QrPurpose,
} from '#shared/types/api'
import { request, seg } from './http'

const scoped = (scope: BookingScope) => (scope === 'group' ? { scope } : undefined)

export const bookingsApi = {
  /**
   * POST /bookings: one or more seats of one place, same time, all-or-nothing.
   * Pass one `idempotencyKey` per booking attempt (e.g. crypto.randomUUID()
   * when the form opens) and reuse it on retries: a repeat returns the
   * original booking instead of booking twice.
   */
  create: (dto: CreateBookingDto, opts: { idempotencyKey?: string } = {}) =>
    request<BookingGroupResponse>('POST', '/bookings', {
      body: dto, headers: opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : undefined,
    }),
  /** GET /bookings: `view` all | upcoming | history; newest created first by default. */
  list: (q: MyBookingsQuery = {}) => request<PageResponse<BookingResponse>>('GET', '/bookings', { query: q }),
  /** GET /bookings/upcoming: reserved, checked in and overdue; soonest first. */
  upcoming: (q: BookingListQuery = {}) => request<PageResponse<BookingResponse>>('GET', '/bookings/upcoming', { query: q }),
  /** GET /bookings/history: completed, cancelled and missed; latest first. */
  history: (q: BookingListQuery = {}) => request<PageResponse<BookingResponse>>('GET', '/bookings/history', { query: q }),
  /** GET /bookings/:bookingId (own only; 404 otherwise). */
  get: (bookingId: string) => request<BookingResponse>('GET', `/bookings/${seg(bookingId)}`),
  /**
   * The other seats booked together with `b`. No endpoint returns a group by
   * id, so this filters GET /bookings to the booking's place and window.
   */
  async groupOf(b: BookingResponse): Promise<BookingResponse[]> {
    const page = await request<PageResponse<BookingResponse>>('GET', '/bookings', {
      query: { placeId: b.seat.placeId, from: b.startAt, to: b.endAt, limit: 100 },
    })
    return page.items.filter(x => x.groupId === b.groupId)
  },
  /** PATCH /bookings/:bookingId: new date/time (not started, before the cutoff). `group` moves every seat. */
  modify: (bookingId: string, dto: ModifyBookingDto, scope: BookingScope = 'booking') =>
    request<BookingGroupResponse>('PATCH', `/bookings/${seg(bookingId)}`, { body: dto, query: scoped(scope) }),
  /** POST /bookings/:bookingId/extend: later end (reserved or checked in, up to maxExtensions). */
  extend: (bookingId: string, endAt: string, scope: BookingScope = 'booking') =>
    request<BookingGroupResponse>('POST', `/bookings/${seg(bookingId)}/extend`, { body: { endAt }, query: scoped(scope) }),
  /** POST /bookings/:bookingId/cancel: before the cutoff. */
  cancel: (bookingId: string, reason?: string, scope: BookingScope = 'booking') =>
    request<BookingGroupResponse>('POST', `/bookings/${seg(bookingId)}/cancel`, { body: reason ? { reason } : {}, query: scoped(scope) }),
  /** GET /bookings/:bookingId/qr-code: issues a one-time QR and revokes the previous one. */
  qrCode: (bookingId: string, purpose: QrPurpose = 'CHECK_IN', mode: QrMode = 'GROUP') =>
    request<QrCodesResponse>('GET', `/bookings/${seg(bookingId)}/qr-code`, { query: { purpose, mode } }),
  /** GET /bookings/:bookingId/check-in-status: window, minutes left (USER own, or staff). */
  checkInStatus: (bookingId: string) => request<CheckInStatusResponse>('GET', `/bookings/${seg(bookingId)}/check-in-status`),
}

export const attendanceApi = {
  /** POST /check-in/scan: opens 15 min before the start, until start + grace. Staff may scan anyone's QR. */
  checkIn: (qr: string) => request<AttendanceResponse>('POST', '/check-in/scan', { body: { qr } }),
  /** POST /check-out/scan: also closes a forgotten checkout. */
  checkOut: (qr: string) => request<AttendanceResponse>('POST', '/check-out/scan', { body: { qr } }),
}
