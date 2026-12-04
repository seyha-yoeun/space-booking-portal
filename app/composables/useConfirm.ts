import ConfirmDialog from '~/components/ConfirmDialog.vue'

export interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
}

/**
 * Promise-based confirmation.
 *
 *   const confirm = useConfirm()
 *   if (!(await confirm({ title: 'Cancel this booking?', destructive: true, confirmLabel: 'Cancel booking' }))) return
 *
 *   const answer = await confirm.withReason({ title: 'Cancel for the member?', reason: { label: 'Reason' } })
 *   if (answer) api.admin.bookings.updateStatus(id, { action: 'CANCEL', reason: answer.reason || undefined })
 */
export function useConfirm() {
  const overlay = useOverlay()
  const dialog = overlay.create(ConfirmDialog)

  async function confirm(options: ConfirmOptions): Promise<boolean> {
    const result = await dialog.open({ ...options, reason: null }).result
    return result === true
  }

  async function withReason(options: ConfirmOptions & { reason: { label: string, placeholder?: string } }): Promise<{ reason: string } | null> {
    const result = await dialog.open(options).result
    return typeof result === 'object' && result ? result : null
  }

  return Object.assign(confirm, { withReason })
}
