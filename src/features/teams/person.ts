import type { Person } from "@/lib/wikidata/parse";

export const PERSON_ID = /^Q[1-9]\d{0,11}$/;
const ADULT = 18;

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
  bornOn: string,
  today: string,
  rules: { fixedPoints: number | null; captainDoubles: boolean },
  isCaptain = false,
): number {
  const base = rules.fixedPoints ?? Math.max(1, 100 - ageOn(bornOn, today));
  return isCaptain && rules.captainDoubles ? base * 2 : base;
}
