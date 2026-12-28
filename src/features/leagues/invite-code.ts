/** Stessi caratteri del database: mancano 0, 1, I e O, che si confondono. */
const CODE = /^[2-9A-HJ-NP-Z]{8}$/;

/** Accetta il codice come lo si scrive a mano: minuscole, spazi e trattini non contano. */
export function parseInviteCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return CODE.test(code) ? code : null;
}

export function formatInviteCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
