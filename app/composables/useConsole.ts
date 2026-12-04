/** Console sidebar state below lg (opened from ConsoleHeader's menu button). */
export function useConsoleNav() {
  const open = useState('console-nav-open', () => false)
  return reactive({ open })
}

/**
 * Badge counts in the console sidebar ("Bookings 2" in red = checkouts overdue,
 * "Users 1" = pending admin requests for super admins). Pages that load these
 * numbers anyway may update them; the console layout refreshes them on a timer.
 */
export function useConsoleCounts() {
  return useState<Partial<Record<ConsoleCountKey, number>>>('console-counts', () => ({}))
}
