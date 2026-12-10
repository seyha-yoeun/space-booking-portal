/** /integrations/library/my-link (USER only): the member's library (LMS) card link. */
import type { LibraryLinkResponse } from '#shared/types/api'
import { request, requestVoid } from './http'

export const libraryLinkApi = {
  /** GET: the linked member; 404 when there is none. */
  get: () => request<LibraryLinkResponse>('GET', '/integrations/library/my-link'),
  /** POST { code }: the one-time code from the library system (400 invalid or used, 409 already linked). */
  confirm: (code: string) => request<LibraryLinkResponse>('POST', '/integrations/library/my-link', { body: { code } }),
  /** DELETE (204) */
  unlink: () => requestVoid('DELETE', '/integrations/library/my-link'),
}
