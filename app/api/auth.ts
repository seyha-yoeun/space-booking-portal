/** /auth: sign-in, registration, OTP flows and admin requests (src/auth/controllers/auth.controller.ts). */
import type {
  AdminRequestResponse, AuthUserResponse, MessageResponse, RegisterDto, SessionUserResponse,
} from '#shared/types/api'
import { request, seg } from './http'

export const authApi = {
  /** GET /auth/me: the signed-in user (401 when signed out). Prefer `useSession()` in pages. */
  me: () => request<AuthUserResponse>('GET', '/auth/me'),
  /** POST /auth/login: the BFF keeps the tokens in httpOnly cookies and answers `{ user }`. Prefer `useSession().login()`. */
  login: (email: string, password: string) => request<SessionUserResponse>('POST', '/auth/login', { body: { email, password } }),
  /** POST /auth/refresh-token: renews the session from the cookie (the BFF also does this on demand). */
  refresh: () => request<SessionUserResponse>('POST', '/auth/refresh-token'),
  /** POST /auth/register: same answer whether or not the email exists. `roleId`: ROLE_IDS (shared/domain.ts). */
  register: (dto: RegisterDto) => request<MessageResponse>('POST', '/auth/register', { body: dto }),
  /** POST /auth/verify-email */
  verifyEmail: (email: string, otp: string) => request<MessageResponse>('POST', '/auth/verify-email', { body: { email, otp } }),
  /** POST /auth/resend-otp: a new verification code (60 s cooldown, same answer either way). */
  resendOtp: (email: string) => request<MessageResponse>('POST', '/auth/resend-otp', { body: { email } }),
  /** POST /auth/forgot-password */
  forgotPassword: (email: string) => request<MessageResponse>('POST', '/auth/forgot-password', { body: { email } }),
  /** POST /auth/reset-password: also signs the account out everywhere. */
  resetPassword: (email: string, otp: string, newPassword: string) =>
    request<MessageResponse>('POST', '/auth/reset-password', { body: { email, otp, newPassword } }),
  /** PATCH /auth/change-password: signs out everywhere, this browser too (the session ends: back to /login). */
  changePassword: (currentPassword: string, newPassword: string) =>
    request<MessageResponse>('PATCH', '/auth/change-password', { body: { currentPassword, newPassword } }),
  /** POST /auth/logout: always succeeds; cookies are cleared. Prefer `useSession().logout()`. */
  logout: () => request<MessageResponse>('POST', '/auth/logout'),
  /** POST /auth/logout-all: every device. Prefer `useSession().logoutAll()`. */
  logoutAll: () => request<MessageResponse>('POST', '/auth/logout-all'),
  /** GET /auth/admin-requests (SUPER_ADMIN): verified pending admin registrations, oldest first. */
  adminRequests: () => request<AdminRequestResponse[]>('GET', '/auth/admin-requests'),
  /** POST /auth/admin-requests/:userId/approve | reject (SUPER_ADMIN). */
  decideAdminRequest: (userId: string, decision: 'approve' | 'reject') =>
    request<MessageResponse>('POST', `/auth/admin-requests/${seg(userId)}/${decision}`),
}
