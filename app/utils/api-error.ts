/**
 * Errors from the API, in one shape. Every `api.*` call rejects with an
 * ApiError (auto-imported); `errorMessage(e)` turns anything thrown into text
 * written for people. The backend's messages are already user-facing
 * ("This seat is already booked for that time"), so they are shown as they
 * are; network failures and server errors get a calm generic sentence.
 */
import type { ApiErrorBody } from '#shared/types/api'

export class ApiError extends Error {
  override readonly name = 'ApiError'
  /** HTTP status; 0 when the request never got an answer (offline, BFF down). */
  readonly statusCode: number
  /** Nest's reason phrase ('Conflict'), when the API sent one. */
  readonly error: string | undefined
  /** Every message the API sent (validation errors come as a list). */
  readonly messages: string[]
  /** Seconds to wait, from Retry-After (429), else null. */
  readonly retryAfter: number | null
  /** X-Request-Id of the failed call, for support. */
  readonly requestId: string | null

  constructor(init: { statusCode: number, messages: string[], error?: string, retryAfter?: number | null, requestId?: string | null }) {
    super(init.messages.join('. ') || init.error || `Request failed (${init.statusCode})`)
    this.statusCode = init.statusCode
    this.error = init.error
    this.messages = init.messages
    this.retryAfter = init.retryAfter ?? null
    this.requestId = init.requestId ?? null
  }

  /** From a body in Nest's shape `{ statusCode, message, error }` (or anything else). */
  static fromResponse(status: number, body: unknown, headers?: Headers): ApiError {
    const b = (body && typeof body === 'object' ? body : {}) as Partial<ApiErrorBody>
    const raw = b.message
    const messages = (Array.isArray(raw) ? raw : raw ? [raw] : []).map(m => String(m).trim()).filter(Boolean)
    const retry = Number.parseInt(headers?.get('retry-after') ?? '', 10)
    return new ApiError({
      statusCode: status,
      messages,
      error: typeof b.error === 'string' ? b.error : undefined,
      retryAfter: Number.isFinite(retry) ? retry : null,
      requestId: headers?.get('x-request-id') ?? null,
    })
  }
}

export function isApiError(e: unknown): e is ApiError {
  return e instanceof ApiError
}

const OFFLINE = 'We couldn’t reach Space Booking. Check your connection and try again.'
const SERVER = 'Something went wrong on our side. Please try again in a moment.'
/** The API's guard messages are not meant for people; everything else is. */
const GUARD: Record<string, string> = {
  'Unauthorized': 'Your session has ended. Please sign in again.',
  'No token provided': 'Your session has ended. Please sign in again.',
  'Access denied: insufficient role': 'You don’t have access to this.',
}

/** Text for people, for any thrown value. */
export function errorMessage(e: unknown): string {
  if (!isApiError(e)) return SERVER
  if (e.statusCode === 0) return OFFLINE
  if (e.statusCode >= 500) return SERVER
  if (e.statusCode === 429) {
    return e.retryAfter
      ? `Too many attempts. Try again in ${e.retryAfter} s.`
      : 'Too many attempts. Please wait a moment and try again.'
  }
  return GUARD[e.message] ?? (e.message || SERVER)
}
