import { cleanLines, cleanText } from "@/lib/clean-text";
import { addDays, oneYearAfter, parseDate } from "@/lib/dates";
import { it } from "@/messages/it";

export type Bonus = {
  name: string;
  points: number;
  /** Quando si assegna. */
  description?: string | null;
};
export type SavedBonus = Bonus & { id: string };
export type Rules<B extends Bonus = Bonus> = {
  namesPerTeam: number;
  /** Null: 100 meno l'età. */
  fixedPoints: number | null;
  captainDoubles: boolean;
  repeatedNames: boolean;
  /** «Morte maledetta»: un nome sotto i 40 anni vale il 50% in più. */
  cursedUnder40: boolean;
  /** Un posto in più per una persona conosciuta solo dal gruppo. */
  localPerson: boolean;
  /** Le squadre le approvano tutti, a maggioranza. Se no, solo chi amministra. */
  teamsVoted: boolean;
  startsOn: string;
  endsOn: string;
  bonuses: B[];
  /** I patti scritti a parole. L'invito non li mostra. */
  notes: string | null;
};
export type LeagueInput = Rules & { name: string };
export type LeagueErrors = Partial<Record<"name" | "namesPerTeam" | "fixedPoints" | "startsOn" | "endsOn" | "bonuses" | "notes", string>>;

export const MAX_BONUSES = 20;
export const MAX_NOTES = 2000;

/** Il regolamento da cui parte ogni lega nuova: quello del gruppo per cui è nata l'app. */
export function proposedRules(today: string): Rules {
  // Una settimana per invitare e comporre le squadre.
  const startsOn = addDays(today, 7);
  return {
    namesPerTeam: 10,
    fixedPoints: null,
    captainDoubles: true,
    repeatedNames: true,
    cursedUnder40: true,
    localPerson: true,
    teamsVoted: true,
    startsOn,
    endsOn: oneYearAfter(startsOn),
    bonuses: it.rulebook.bonuses.map((bonus) => ({ ...bonus })),
    notes: it.rulebook.notes,
  };
}

function parseWhole(value: unknown, min: number, max: number): number | null {
  if (typeof value !== "string" || !/^\d{1,4}$/.test(value.trim())) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

function parseBonuses(form: FormData): RuleChange["bonuses"] | null {
  const names = form.getAll("bonusName");
  const points = form.getAll("bonusPoints");
  const ids = form.getAll("bonusId");
  const descriptions = form.getAll("bonusDescription");
  if (names.length !== points.length) return null;
  const bonuses: RuleChange["bonuses"] = [];
  for (const [i, typed] of names.entries()) {
    if (typed === "" && points[i] === "") continue; // Una riga lasciata vuota non è un bonus.
    const name = cleanText(typed, 2, 40);
    const value = parseWhole(points[i], 1, 1000);
    const description = descriptions[i] ? cleanText(descriptions[i], 1, 200) : null;
    if (!name || !value || (descriptions[i] && !description)) return null;
    bonuses.push({ id: ids[i] ? String(ids[i]) : null, name, points: value, description });
  }
  return bonuses;
}

export type RuleChange = {
  fixedPoints: number | null;
  captainDoubles: boolean;
  cursedUnder40: boolean;
  endsOn: string;
  notes: string | null;
  /** `id` null per un bonus nuovo. */
  bonuses: (Bonus & { id: string | null })[];
};

/** Legge il modulo delle regole dopo l'avvio. Il numero di nomi, i nomi ripetuti e il local non ci sono. */
export function parseRuleChange(form: FormData): { change: RuleChange } | { errors: LeagueErrors } {
  const errors: LeagueErrors = {};
  const fixed = form.get("scoring") === "fixed";
  const fixedPoints = fixed ? parseWhole(form.get("fixedPoints"), 1, 1000) : null;
  if (fixed && !fixedPoints) errors.fixedPoints = it.errors.fixedPoints;
  const endsOn = parseDate(form.get("endsOn"));
  if (!endsOn) errors.endsOn = it.errors.endsOnRunning;
  const bonuses = parseBonuses(form);
  if (!bonuses) errors.bonuses = it.errors.bonus;
  else if (bonuses.length > MAX_BONUSES) errors.bonuses = it.errors.tooManyBonuses;
  const notes = cleanLines(form.get("notes"), MAX_NOTES);
  if (notes === null) errors.notes = it.errors.notes;
  if (!endsOn || !bonuses || Object.keys(errors).length > 0) return { errors };
  return {
    change: {
      fixedPoints,
      captainDoubles: form.get("captain") === "double",
      cursedUnder40: form.get("cursed") === "on",
      endsOn,
      bonuses,
      notes: notes || null,
    },
  };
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

  const notes = cleanLines(form.get("notes"), MAX_NOTES);
  if (notes === null) errors.notes = it.errors.notes;

  if (!name || !namesPerTeam || !startsOn || !endsOn || !bonuses || Object.keys(errors).length > 0) return { errors };
  return {
    league: {
      name,
      namesPerTeam,
      fixedPoints,
      captainDoubles: form.get("captain") === "double",
      repeatedNames: form.get("repeated") === "allowed",
      cursedUnder40: form.get("cursed") === "on",
      localPerson: form.get("local") === "on",
      teamsVoted: form.get("approval") !== "admin",
      startsOn,
      endsOn,
      bonuses: bonuses.map(({ name, points, description }) => ({ name, points, description })),
      notes: notes || null,
    },
  };
}
