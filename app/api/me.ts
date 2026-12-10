/** The signed-in user's own account: /users/me (USER and staff), src/users/controllers/users.controller.ts. */
import type {
  ActivityItem, BookingSummary, MessageResponse, MyProfileResponse, NotificationResponse, PageResponse,
  PaginationQuery, SessionResponse, UpdateMyProfileDto,
} from '#shared/types/api'
import { request, requestVoid, seg } from './http'

export const meApi = {
  /** GET /users/me: profile, sign-in methods, linked accounts, pendingEmail. */
  get: () => request<MyProfileResponse>('GET', '/users/me'),
  /** PATCH /users/me: name and avatarUrl (https; null clears it). */
  update: (dto: UpdateMyProfileDto) => request<MyProfileResponse>('PATCH', '/users/me', { body: dto }),
  /** DELETE /users/me (204): pending bookings cancelled, signed out everywhere; 409 while checked in. `password` unless Google-only. */
  close: (password?: string) => requestVoid('DELETE', '/users/me', { body: password === undefined ? {} : { password } }),
  /** GET /users/me/summary */
  summary: () => request<BookingSummary>('GET', '/users/me/summary'),
  /** POST /users/me/email (202): a code goes to the new address. */
  requestEmailChange: (newEmail: string, password?: string) =>
    request<MessageResponse>('POST', '/users/me/email', { body: password === undefined ? { newEmail } : { newEmail, password } }),
  /** POST /users/me/email/confirm: returns the updated profile; 409 if the address was taken meanwhile. */
  confirmEmailChange: (otp: string) => request<MyProfileResponse>('POST', '/users/me/email/confirm', { body: { otp } }),
  /** GET /users/me/sessions: `current` marks this browser. */
  sessions: () => request<SessionResponse[]>('GET', '/users/me/sessions'),
  /** DELETE /users/me/sessions/:sessionId (204). Revoking the current one signs this browser out. */
  revokeSession: (sessionId: string) => requestVoid('DELETE', `/users/me/sessions/${seg(sessionId)}`),
  /** GET /users/me/notifications: alert history, newest first. */
  notifications: (q: PaginationQuery = {}) => request<PageResponse<NotificationResponse>>('GET', '/users/me/notifications', { query: q }),
  /** GET /users/me/activity: events on my bookings, newest first. */
  activity: (q: PaginationQuery = {}) => request<PageResponse<ActivityItem>>('GET', '/users/me/activity', { query: q }),
}
