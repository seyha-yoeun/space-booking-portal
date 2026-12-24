/**
 * Form schemas (Zod) that mirror the API's class-validator rules, so a form
 * catches what the API would refuse before sending it. Use them with Nuxt UI:
 *
 *   <UForm :schema="loginSchema" :state="state" @submit="onSubmit">
 *
 * Sources (space-booking-api): src/auth/dto/auth.dto.ts, src/users/dto/user.dto.ts.
 * The API stays the authority: always show its errors too (useAction does).
 *
 * Passwords: the API has no complexity rule. A password being set must be
 * 8+ characters and at most 72 bytes (bcrypt ignores the rest); login only
 * requires 8+ characters, so accounts with older long passwords still work.
 */
import { z } from 'zod'

const NO_CONTROL_CHARS = /^\P{Cc}*$/u
const byteLength = (s: string) => new TextEncoder().encode(s).length

// ── Fields ─────────────────────────────────────────────────────────────────
/** @IsEmail(). */
export const emailSchema = z.string().trim().min(1, 'Enter your email address').pipe(z.email('Enter a valid email address'))

/** A password being set (register, reset, change): @MinLength(8), at most 72 bytes. */
export const newPasswordSchema = z.string()
  .min(8, 'Use at least 8 characters')
  .refine(v => byteLength(v) <= 72, 'Use at most 72 bytes (about 72 letters, fewer with emoji)')

/** A password being checked (login, current password): @MinLength(8). */
export const currentPasswordSchema = z.string().min(1, 'Enter your password').min(8, 'Passwords have at least 8 characters')

/** The emailed one-time code: 6 digits (the API issues randomInt(100000, 999999)). */
export const otpSchema = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code')

/** A person's name: trimmed, 1..100 characters, no control characters (UpdateMyProfileDto, CreateUserDto). */
export const nameSchema = z.string().trim()
  .min(1, 'Enter a name')
  .max(100, 'Use at most 100 characters')
  .regex(NO_CONTROL_CHARS, 'Remove line breaks and other control characters')

/** avatarUrl: an https URL up to 500 characters; null removes the avatar. */
export const avatarUrlSchema = z.string().trim()
  .max(500, 'Use at most 500 characters')
  .pipe(z.url({ protocol: /^https$/, error: 'Enter an https:// link' }))

// ── Forms (one per DTO) ────────────────────────────────────────────────────
/** POST /auth/login (LoginDto). */
export const loginSchema = z.object({
  email: emailSchema,
  password: currentPasswordSchema,
})

/** POST /auth/register (RegisterDto). `roleId`: ROLE_IDS.USER, or ROLE_IDS.ADMIN to request staff access. */
export const registerSchema = z.object({
  email: emailSchema,
  password: newPasswordSchema,
  // RegisterDto: @IsNotEmpty @MaxLength(100); trimmed here so blanks don't pass.
  name: z.string().trim().min(1, 'Enter your name').max(100, 'Use at most 100 characters'),
  roleId: z.number().int().min(1),
})

/** POST /auth/verify-email (VerifyEmailDto). */
export const verifyEmailSchema = z.object({ email: emailSchema, otp: otpSchema })

/** POST /auth/forgot-password and /auth/resend-otp. */
export const forgotPasswordSchema = z.object({ email: emailSchema })

/** POST /auth/reset-password (ResetPasswordDto). */
export const resetPasswordSchema = z.object({ email: emailSchema, otp: otpSchema, newPassword: newPasswordSchema })

/** PATCH /auth/change-password (ChangePasswordDto). */
export const changePasswordSchema = z.object({
  currentPassword: currentPasswordSchema,
  newPassword: newPasswordSchema,
})

/** PATCH /users/me (UpdateMyProfileDto). Omit a field to leave it unchanged. */
export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  avatarUrl: avatarUrlSchema.nullable().optional(),
})

/** POST /users/me/email (ChangeEmailDto). `password` is needed unless the account has none (Google only). */
export const changeEmailSchema = z.object({
  newEmail: emailSchema.pipe(z.string().max(255, 'Use at most 255 characters')).transform(v => v.toLowerCase()),
  password: z.string().max(200).optional(),
})

/** POST /users/me/email/confirm (ConfirmEmailChangeDto). */
export const confirmEmailChangeSchema = z.object({ otp: otpSchema })

export type LoginForm = z.infer<typeof loginSchema>
export type RegisterForm = z.infer<typeof registerSchema>
export type VerifyEmailForm = z.infer<typeof verifyEmailSchema>
export type ForgotPasswordForm = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordForm = z.infer<typeof resetPasswordSchema>
export type ChangePasswordForm = z.infer<typeof changePasswordSchema>
export type UpdateProfileForm = z.infer<typeof updateProfileSchema>
export type ChangeEmailForm = z.infer<typeof changeEmailSchema>
export type ConfirmEmailChangeForm = z.infer<typeof confirmEmailChangeSchema>
