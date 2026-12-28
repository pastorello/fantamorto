import type { Rules } from "@/features/leagues/rules";
import type { Person } from "@/lib/wikidata/parse";

/** Un local non viene da Wikidata: l'ha scritto un giocatore. */
export const isLocal = (personId: string) => personId.startsWith("L");

export const PERSON_ID = /^Q[1-9]\d{0,11}$/;
export const ADULT = 18;
export const CURSED_BELOW = 40;

/** Anni compiuti in un certo giorno. Chi è nato il 29 febbraio li compie il 1° marzo. */
export function ageOn(bornOn: string, day: string): number {
  const years = Number(day.slice(0, 4)) - Number(bornOn.slice(0, 4));
  return day.slice(5) < bornOn.slice(5) ? years - 1 : years;
}

export type Refusal = "dead" | "noBirthday" | "minor";

/** Perché una persona non si può scegliere, o null se si può. */
export function refusal(person: Person, today: string): Refusal | null {
  if (person.dead) return "dead";
  if (!person.bornOn) return "noBirthday";
  return ageOn(person.bornOn, today) < ADULT ? "minor" : null;
}

/** Quanto varrebbe oggi. I punti veri li calcola il database, sui decessi confermati. */
export function worthToday(
  person: { bornOn: string; isCaptain?: boolean; isCursed?: boolean },
  today: string,
  rules: Pick<Rules, "fixedPoints" | "captainDoubles" | "cursedUnder40">,
): number {
  const base = rules.fixedPoints ?? Math.max(1, 100 - ageOn(person.bornOn, today));
  const cursed = person.isCursed && rules.cursedUnder40 ? 1.5 : 1;
  const captain = person.isCaptain && rules.captainDoubles ? 2 : 1;
  return Math.ceil(base * cursed * captain);
}
