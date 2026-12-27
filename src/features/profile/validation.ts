export const NAME_MIN = 2;
export const NAME_MAX = 30;

/** Gli stessi limiti valgono nel database, sulla tabella profiles. */
export function parseDisplayName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFC").replace(/\s+/g, " ").trim();
  const length = [...name].length;
  if (length < NAME_MIN || length > NAME_MAX) return null;
  // Niente caratteri di controllo o invisibili, che permetterebbero nomi che sembrano vuoti o uguali.
  return /[\p{Cc}\p{Cf}]/u.test(name) ? null : name;
}
