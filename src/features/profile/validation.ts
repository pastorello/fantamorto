import { cleanText } from "@/lib/clean-text";

/** Gli stessi limiti valgono nel database, sulla tabella profiles. */
export function parseDisplayName(value: unknown): string | null {
  return cleanText(value, 2, 30);
}
