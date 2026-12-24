/** Web Crypto and base64url helpers (the server targets the Web platform APIs, not Node's). */
export const uuid = () => crypto.randomUUID()

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** `n` random bytes as base64url (32 bytes → 43 characters). */
export const randomToken = (n: number) => toBase64Url(crypto.getRandomValues(new Uint8Array(n)))

export const base64UrlEncode = (text: string) => toBase64Url(new TextEncoder().encode(text))

export function base64UrlDecode(text: string): string {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(text.length / 4) * 4, '=')
  return new TextDecoder().decode(Uint8Array.from(atob(base64), c => c.charCodeAt(0)))
}

export const byteLength = (text: string) => new TextEncoder().encode(text).length
