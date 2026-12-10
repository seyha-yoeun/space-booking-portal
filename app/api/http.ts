/**
 * The transport under `api.*`: same-origin calls to the BFF at /api/v1 (the
 * browser never sees a token; the session is in httpOnly cookies). Rejects
 * with ApiError. When the BFF says the session ended (`x-session-ended`), the
 * handler registered by app/plugins/api-session.ts resets the session.
 */

/** Query values; undefined, null, '' and [] are dropped before sending. */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[]
export type QueryParams = { [key: string]: QueryValue } | object

export interface RequestOptions {
  query?: QueryParams
  body?: unknown
  headers?: Record<string, string>
}

export type SessionEndedReason = 'expired' | 'revoked'
let sessionEndedHandler: ((reason: SessionEndedReason) => void) | null = null

/** Called once by the api-session plugin. */
export function onSessionEnded(handler: (reason: SessionEndedReason) => void) {
  sessionEndedHandler = handler
}

const http = $fetch.create({
  baseURL: '/api/v1',
  credentials: 'same-origin',
  retry: 0,
  onResponse({ response }) {
    const reason = response.headers.get('x-session-ended')
    if (reason === 'expired' || reason === 'revoked') sessionEndedHandler?.(reason)
  },
})

export function cleanQuery(query: QueryParams | undefined): Record<string, string | number | boolean | (string | number)[]> | undefined {
  if (!query) return undefined
  const out: Record<string, string | number | boolean | (string | number)[]> = {}
  for (const [key, value] of Object.entries(query) as [string, QueryValue][]) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      if (value.length) out[key] = [...value]
    }
    else out[key] = value as string | number | boolean
  }
  return Object.keys(out).length ? out : undefined
}

/** Any failure as an ApiError (statusCode 0 when there was no answer at all). */
export function toApiError(e: unknown): ApiError {
  if (isApiError(e)) return e
  const response = (e as { response?: Response & { _data?: unknown } } | null)?.response
  if (response) return ApiError.fromResponse(response.status, response._data, response.headers)
  return new ApiError({ statusCode: 0, messages: [], error: 'Network Error' })
}

export async function request<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, opts: RequestOptions = {}): Promise<T> {
  try {
    const data = await http<T>(path, {
      method,
      query: cleanQuery(opts.query),
      body: opts.body as Record<string, unknown> | undefined,
      headers: opts.headers,
    })
    // 204 and other empty answers resolve to undefined.
    return (data === '' || data === null ? undefined : data) as T
  }
  catch (e) {
    throw toApiError(e)
  }
}

/** For answers without a body (204). */
export async function requestVoid(method: 'POST' | 'PATCH' | 'PUT' | 'DELETE', path: string, opts: RequestOptions = {}): Promise<void> {
  await request<unknown>(method, path, opts)
}

/** A path parameter, encoded. */
export const seg = (value: string | number) => encodeURIComponent(String(value))
