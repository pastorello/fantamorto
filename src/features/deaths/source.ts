/** L'indirizzo di una pagina web, o null. Niente altri tipi di link: tutta la lega lo può aprire. */
export function parseSource(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const typed = value.trim();
  if (!/^https?:\/\//i.test(typed) || !URL.canParse(typed)) return null;
  const { href, hostname } = new URL(typed);
  return hostname.includes(".") && href.length <= 500 ? href : null;
}
