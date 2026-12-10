/** /telegram (USER only): alert subscription, src/telegram/controllers/telegram.controller.ts. */
import type { TelegramLinkResponse, TelegramStatusResponse } from '#shared/types/api'
import { request, requestVoid } from './http'

export const telegramApi = {
  /** POST /telegram/link: one-time t.me deep link (409 if already linked, 503 if the bot is not configured). */
  link: () => request<TelegramLinkResponse>('POST', '/telegram/link'),
  /** GET /telegram/status: poll it after opening the link. */
  status: () => request<TelegramStatusResponse>('GET', '/telegram/status'),
  /** DELETE /telegram/unlink (204) */
  unlink: () => requestVoid('DELETE', '/telegram/unlink'),
}
