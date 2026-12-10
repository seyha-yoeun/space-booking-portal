/**
 * A small stand-in for Nest's global ValidationPipe (whitelist +
 * forbidNonWhitelisted + transform) with class-validator's default messages,
 * so the mock answers bad input with the same `400 { message: string[] }`.
 * Only what the API's DTOs use is implemented.
 */
import { fail } from './http'

/** Returns the error message(s) for one value, or null when it passes. */
export type Check = (value: unknown, prop: string) => string | string[] | null

export interface Field {
  checks: Check[]
  /** undefined skips the checks (@IsOptional / ValidateIf(v !== undefined)). */
  optional?: boolean
  /** null also skips the checks (fields that may be cleared with null). */
  nullable?: boolean
  /** Runs before the checks (@Transform / @Type). */
  transform?: (value: unknown) => unknown
  /** Value used when the field is absent (DTO property initialisers). */
  default?: unknown
}

export type Schema = Record<string, Field>

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
// ISO 8601 date-time as the API receives it (strict: a real calendar date).
const ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:?\d{2})?)?$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// ── Checks (class-validator default messages) ───────────────────────────────
export const isString: Check = (v, p) => (typeof v === 'string' ? null : `${p} must be a string`)
export const isNotEmpty: Check = (v, p) => (v === '' || v === null || v === undefined ? `${p} should not be empty` : null)
export const minLength = (n: number): Check => (v, p) =>
  typeof v === 'string' && v.length >= n ? null : `${p} must be longer than or equal to ${n} characters`
export const maxLength = (n: number): Check => (v, p) =>
  typeof v === 'string' && v.length > n ? `${p} must be shorter than or equal to ${n} characters` : null
export const length = (min: number, max: number): Check => (v, p) => {
  if (typeof v !== 'string' || v.length < min) return `${p} must be longer than or equal to ${min} characters`
  return v.length > max ? `${p} must be shorter than or equal to ${max} characters` : null
}
export const isEmail: Check = (v, p) => (typeof v === 'string' && EMAIL.test(v) ? null : `${p} must be an email`)
export const isInt: Check = (v, p) => (Number.isInteger(v) ? null : `${p} must be an integer number`)
export const isNumber: Check = (v, p) =>
  typeof v === 'number' && Number.isFinite(v) ? null : `${p} must be a number conforming to the specified constraints`
export const min = (n: number): Check => (v, p) => (typeof v === 'number' && v >= n ? null : `${p} must not be less than ${n}`)
export const max = (n: number): Check => (v, p) => (typeof v === 'number' && v <= n ? null : `${p} must not be greater than ${n}`)
export const isBoolean: Check = (v, p) => (typeof v === 'boolean' ? null : `${p} must be a boolean value`)
export const isUUID: Check = (v, p) => (typeof v === 'string' && UUID.test(v) ? null : `${p} must be a UUID`)
export const isISO8601: Check = (v, p) =>
  typeof v === 'string' && ISO.test(v) && !Number.isNaN(new Date(v).getTime()) ? null : `${p} must be a valid ISO 8601 date string`
export const isIn = (values: readonly unknown[]): Check => (v, p) =>
  values.includes(v) ? null : `${p} must be one of the following values: ${values.join(', ')}`
export const isArray: Check = (v, p) => (Array.isArray(v) ? null : `${p} must be an array`)
export const arrayMinSize = (n: number): Check => (v, p) =>
  Array.isArray(v) && v.length >= n ? null : `${p} must contain at least ${n} elements`
export const arrayMaxSize = (n: number): Check => (v, p) =>
  Array.isArray(v) && v.length > n ? `${p} must contain no more than ${n} elements` : null
export const arrayUnique = (key: (x: unknown) => unknown = x => x, message?: string): Check => (v, p) =>
  Array.isArray(v) && new Set(v.map(key)).size !== v.length ? (message ?? `All ${p}'s elements must be unique`) : null
export const eachUUID: Check = (v, p) =>
  Array.isArray(v) && v.every(x => typeof x === 'string' && UUID.test(x)) ? null : `each value in ${p} must be a UUID`
export const eachIn = (values: readonly unknown[]): Check => (v, p) =>
  Array.isArray(v) && v.every(x => values.includes(x)) ? null : `each value in ${p} must be one of the following values: ${values.join(', ')}`
export const isHttpsUrl: Check = (v, p) => {
  if (typeof v !== 'string') return `${p} must be a URL address`
  try {
    return new URL(v).protocol === 'https:' ? null : `${p} must be a URL address`
  }
  catch {
    return `${p} must be a URL address`
  }
}
export const matches = (re: RegExp, message?: string): Check => (v, p) =>
  typeof v === 'string' && re.test(v) ? null : (message?.replace('$property', p) ?? `${p} must match ${re} regular expression`)
export const custom = (ok: (v: unknown) => boolean, message: string): Check => (v, p) =>
  ok(v) ? null : message.replace('$property', p)

/** A nested object (@ValidateNested + @Type): messages are prefixed with the path. */
export const nested = (schema: Schema): Check => (v, p) => {
  if (!isObj(v)) return `${p} must be an object`
  const errors = collect(v, schema)
  return errors.length ? errors.map(e => `${p}.${e}`) : null
}
/** An array of nested objects (@ValidateNested({ each: true })). */
export const nestedEach = (schema: Schema): Check => (v, p) => {
  if (!Array.isArray(v)) return null
  const errors = v.flatMap((item, i) => (isObj(item) ? collect(item, schema).map(e => `${p}.${i}.${e}`) : [`${p}.${i} must be an object`]))
  return errors.length ? errors : null
}

// ── Transforms ─────────────────────────────────────────────────────────────
export const trim = (v: unknown) => (typeof v === 'string' ? v.trim() : v)
export const lower = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase() : v)
export const upper = (v: unknown) => (typeof v === 'string' ? v.trim().toUpperCase() : v)
/** @Type(() => Number) on query strings. */
export const toNumber = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? Number(v) : v)
/** 'true' / 'false' query strings. */
export const toBool = (v: unknown) => (v === 'true' ? true : v === 'false' ? false : v)

// ── Field shorthands ───────────────────────────────────────────────────────
export const req = (...checks: Check[]): Field => ({ checks })
export const opt = (...checks: Check[]): Field => ({ checks, optional: true })
/** May be omitted or null (null clears the column). */
export const optNull = (...checks: Check[]): Field => ({ checks, optional: true, nullable: true })

function collect(input: Record<string, unknown>, schema: Schema): string[] {
  const errors: string[] = []
  for (const key of Object.keys(input)) {
    if (!(key in schema)) errors.push(`property ${key} should not exist`)
  }
  for (const [key, field] of Object.entries(schema)) {
    let value = input[key]
    if (field.transform) value = field.transform(value)
    if (value === undefined && field.default !== undefined) value = field.default
    input[key] = value
    if (value === undefined && field.optional) continue
    if (value === null && field.nullable) continue
    for (const check of field.checks) {
      const result = check(value, key)
      if (result) errors.push(...(Array.isArray(result) ? result : [result]))
    }
  }
  return errors
}

/**
 * Validates and transforms a body or query object in place and returns it as
 * the DTO type. Unknown properties are rejected, like forbidNonWhitelisted.
 */
export function validate<T>(input: unknown, schema: Schema): T {
  if (input !== undefined && input !== null && !isObj(input)) fail(400, ['request body must be an object'])
  const obj: Record<string, unknown> = isObj(input) ? { ...input } : {}
  const errors = collect(obj, schema)
  if (errors.length) fail(400, errors)
  for (const key of Object.keys(obj)) if (obj[key] === undefined) delete obj[key]
  return obj as T
}

// ── Common query parts ─────────────────────────────────────────────────────
export const PAGINATION: Schema = {
  page: { checks: [isInt, min(1)], transform: toNumber, default: 1 },
  limit: { checks: [isInt, min(1), max(100)], transform: toNumber, default: 20 },
}
export function sortable(fields: readonly string[]): Schema {
  return {
    ...PAGINATION,
    sortBy: opt(isIn(fields)),
    order: opt(isIn(['ASC', 'DESC'])),
  }
}

/** ParseUUIDPipe on a route param. */
export function uuidParam(value: string | undefined): string {
  if (!value || !UUID.test(value)) fail(400, 'Validation failed (uuid is expected)')
  return value
}
