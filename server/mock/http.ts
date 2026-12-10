/**
 * Errors in Nest's default shape. Handlers throw with `fail()`; the router turns
 * the error into `{ statusCode, message, error }` exactly as the backend's
 * exception layer would.
 */
import type { ApiErrorBody } from '#shared/types/api'

const REASON: Record<number, string> = {
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  503: 'Service Unavailable',
}

export class HttpError extends Error {
  constructor(readonly statusCode: number, readonly body: ApiErrorBody) {
    super(Array.isArray(body.message) ? body.message.join('; ') : body.message)
  }
}

/** `throw new XxxException(message)`: message is a string or, for validation, a list. */
export function fail(statusCode: number, message: string | string[]): never {
  throw new HttpError(statusCode, { statusCode, message, error: REASON[statusCode] ?? 'Error' })
}

/**
 * `throw new XxxException()` without a message: Nest then answers
 * `{ statusCode, message: 'Unauthorized' }` with no `error` field.
 */
export function failBare(statusCode: number): never {
  throw new HttpError(statusCode, { statusCode, message: REASON[statusCode] ?? 'Error' })
}
