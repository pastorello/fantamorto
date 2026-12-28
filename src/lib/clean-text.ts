/** Un testo di una riga, ripulito dagli spazi. Null se la lunghezza non va o ha caratteri invisibili. */
export function cleanText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFC").replace(/\s+/g, " ").trim();
  const length = [...text].length;
  if (length < min || length > max) return null;
  // Niente caratteri di controllo o invisibili, che permetterebbero nomi che sembrano vuoti o uguali.
  return /[\p{Cc}\p{Cf}]/u.test(text) ? null : text;
}
