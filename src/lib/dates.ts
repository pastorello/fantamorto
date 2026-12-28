// Le date di gioco sono testi AAAA-MM-GG sul calendario italiano, senza ore né fusi.

export function todayInRome(now = new Date()): string {
  // Lo svedese scrive le date proprio come AAAA-MM-GG.
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(now);
}

export function parseDate(value: unknown): string | null {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  // Il 31 aprile diventerebbe il 1° maggio: si riconosce perché tornando indietro cambia.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? value : null;
}

export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

export function oneYearAfter(date: string): string {
  const [year, month, day] = date.split("-");
  return `${Number(year) + 1}-${month}-${month === "02" && day === "29" ? "28" : day}`;
}

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "UTC" }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** «Agnese, Lucia e Renzo». */
export function formatList(items: string[]): string {
  return new Intl.ListFormat("it-IT").format(items);
}
