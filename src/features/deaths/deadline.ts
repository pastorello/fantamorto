const DAY = 24 * 60 * 60 * 1000;

/** Quanti giorni mancano prima che una proposta si confermi da sola. */
export function daysLeft(proposedAt: string, now = new Date()): number {
  const passed = Math.floor((now.getTime() - Date.parse(proposedAt)) / DAY);
  return Math.max(0, 7 - passed);
}
