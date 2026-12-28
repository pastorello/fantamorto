/** Un testo di più righe. Vuoto se non c'è scritto nulla, null se è troppo lungo o ha caratteri invisibili. */
export function cleanLines(value: unknown, max: number): string | null {
  if (typeof value !== "string") return "";
  const text = value.normalize("NFC").replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").trim();
  return [...text].length > max || /[\p{Cc}\p{Cf}]/u.test(text.replaceAll("\n", "")) ? null : text;
}

/** Un testo di una riga, ripulito dagli spazi. Null se la lunghezza non va o ha caratteri invisibili. */
export function cleanText(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const text = value.normalize("NFC").replace(/\s+/g, " ").trim();
  const length = [...text].length;
  if (length < min || length > max) return null;
  // Niente caratteri di controllo o invisibili, che permetterebbero nomi che sembrano vuoti o uguali.
  return /[\p{Cc}\p{Cf}]/u.test(text) ? null : text;
}
