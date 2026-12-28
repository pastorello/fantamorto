import { cleanText } from "@/lib/clean-text";
import { addDays, oneYearAfter, parseDate } from "@/lib/dates";
import { it } from "@/messages/it";

export type Bonus = { name: string; points: number };
export type SavedBonus = Bonus & { id: string };
export type Rules<B extends Bonus = Bonus> = {
  namesPerTeam: number;
  /** Null: 100 meno l'età. */
  fixedPoints: number | null;
  captainDoubles: boolean;
  repeatedNames: boolean;
  startsOn: string;
  endsOn: string;
  bonuses: B[];
};
export type LeagueInput = Rules & { name: string };
export type LeagueErrors = Partial<Record<"name" | "namesPerTeam" | "fixedPoints" | "startsOn" | "endsOn" | "bonuses", string>>;

export const MAX_BONUSES = 10;

export function proposedRules(today: string): Rules {
  // Una settimana per invitare e comporre le squadre.
  const startsOn = addDays(today, 7);
  return {
    namesPerTeam: 10,
    fixedPoints: null,
    captainDoubles: true,
    repeatedNames: true,
    startsOn,
    endsOn: oneYearAfter(startsOn),
    bonuses: [],
  };
}

function parseWhole(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "string" || !/^\d{1,4}$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

function parseBonuses(form: FormData): Bonus[] | null {
  const names = form.getAll("bonusName");
  const points = form.getAll("bonusPoints");
  if (names.length !== points.length) return null;
  const bonuses: Bonus[] = [];
  for (const [i, typed] of names.entries()) {
    if (typed === "" && points[i] === "") continue; // Una riga lasciata vuota non è un bonus.
    const name = cleanText(typed, 2, 40);
    const value = parseWhole(points[i], 1, 1000);
    if (!name || !value) return null;
    bonuses.push({ name, points: value });
  }
  return bonuses;
}

/** Legge il modulo della lega. Gli stessi limiti valgono nel database. */
export function parseLeague(form: FormData, today: string): { league: LeagueInput } | { errors: LeagueErrors } {
  const errors: LeagueErrors = {};

  const name = cleanText(form.get("name"), 2, 40);
  if (!name) errors.name = it.errors.leagueName;

  const namesPerTeam = parseWhole(form.get("namesPerTeam"), 3, 20);
  if (!namesPerTeam) errors.namesPerTeam = it.errors.namesPerTeam;

  const fixed = form.get("scoring") === "fixed";
  const fixedPoints = fixed ? parseWhole(form.get("fixedPoints"), 1, 1000) : null;
  if (fixed && !fixedPoints) errors.fixedPoints = it.errors.fixedPoints;

  const startsOn = parseDate(form.get("startsOn"));
  if (!startsOn || startsOn < today) errors.startsOn = it.errors.startsOn;

  const endsOn = parseDate(form.get("endsOn"));
  if (!endsOn || endsOn <= (startsOn ?? today)) errors.endsOn = it.errors.endsOn;

  const bonuses = parseBonuses(form);
  if (!bonuses) errors.bonuses = it.errors.bonus;
  else if (bonuses.length > MAX_BONUSES) errors.bonuses = it.errors.tooManyBonuses;

  if (!name || !namesPerTeam || !startsOn || !endsOn || !bonuses || Object.keys(errors).length > 0) return { errors };
  return {
    league: {
      name,
      namesPerTeam,
      fixedPoints,
      captainDoubles: form.get("captain") === "double",
      repeatedNames: form.get("repeated") === "allowed",
      startsOn,
      endsOn,
      bonuses,
    },
  };
}
