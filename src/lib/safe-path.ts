const PLACEHOLDER_ORIGIN = "http://interno.invalid";

/**
 * Restituisce un percorso interno all'app, mai un indirizzo esterno.
 * Serve per tornare alla pagina di partenza dopo l'accesso.
 */
export function safePath(value: unknown, fallback = "/"): string {
  if (typeof value !== "string" || !value.startsWith("/")) return fallback;
  try {
    const url = new URL(value, PLACEHOLDER_ORIGIN);
    if (url.origin !== PLACEHOLDER_ORIGIN) return fallback;
    const path = url.pathname + url.search + url.hash;
    // "/.//sito" diventa "//sito" dopo la normalizzazione.
    return path.startsWith("//") ? fallback : path;
  } catch {
    return fallback;
  }
}

export function withNext(path: string, next: string): string {
  return next === "/" ? path : `${path}?next=${encodeURIComponent(next)}`;
}
