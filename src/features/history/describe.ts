import { formatDate, formatList } from "@/lib/dates";
import type { Bonus } from "@/features/leagues/rules";
import { it } from "@/messages/it";

type Snapshot = { fixedPoints: number | null; captainDoubles: boolean; endsOn: string; bonuses: Bonus[];
  /** Mancano nelle righe scritte prima che la regola esistesse. */
  cursedUnder40?: boolean; notes?: string | null };

export type Entry = {
  kind: string;
  automatic: boolean | null;
  /** Null se l'ha fatto l'app, o se chi l'ha fatto non c'è più. */
  author: string | null;
  person: string | null;
  reason: string | null;
  details: unknown;
};

const bonusText = (bonuses: Bonus[]) =>
  bonuses.length === 0 ? it.history.noBonuses : formatList(bonuses.map(({ name, points }) => `${name} +${points}`));

/** Le regole cambiate, una riga l'una: prima e adesso. */
function ruleChanges(before: Snapshot, after: Snapshot): string[] {
  const scoring = (rules: Snapshot) =>
    rules.fixedPoints === null ? it.rules.byAge : it.rules.fixed(rules.fixedPoints);
  const captain = (rules: Snapshot) => (rules.captainDoubles ? it.rules.doubles : it.rules.none);
  const cursed = (rules: Snapshot) => (rules.cursedUnder40 ? it.rules.cursedWorth : it.rules.none);
  const rows: [string, string, string][] = [
    [it.rules.scoring, scoring(before), scoring(after)],
    [it.rules.captain, captain(before), captain(after)],
    [it.rules.cursed, cursed(before), cursed(after)],
    [it.rules.endsOn, formatDate(before.endsOn), formatDate(after.endsOn)],
    [it.history.bonusNames, bonusText(before.bonuses), bonusText(after.bonuses)],
  ];
  const changes = rows.filter(([, old, now]) => old !== now).map((row) => it.history.change(...row));
  // I testi lunghi non si ripetono qui: quelli nuovi si leggono nelle regole.
  const descriptions = (rules: Snapshot) => rules.bonuses.map((bonus) => bonus.description ?? "").join("\n");
  if (before.bonuses.length === after.bonuses.length && descriptions(before) !== descriptions(after)) {
    changes.push(it.history.descriptions);
  }
  if ((before.notes ?? "") !== (after.notes ?? "")) changes.push(it.history.notes);
  return changes;
}

/** Cosa è successo, in una frase, con i dettagli e il motivo sotto. Vale per la storia e per le email. */
export function describe({ kind, automatic, author, person, reason, details }: Entry): {
  text: string;
  lines: string[];
} {
  const who = author ?? it.history.someone;
  const name = person ?? "";
  const lines: string[] = [];
  if (kind === "rules") {
    const { before, after } = details as { before: Snapshot; after: Snapshot };
    lines.push(...ruleChanges(before, after));
  }
  if (kind === "bonuses") {
    const { added, removed } = details as { added: string[]; removed: string[] };
    if (added.length > 0) lines.push(it.history.added(formatList(added)));
    if (removed.length > 0) lines.push(it.history.removed(formatList(removed)));
  }
  if (reason) lines.push(it.history.reason(reason));
  return { text: sentence(kind, automatic ?? false, who, name), lines };
}

function sentence(kind: string, automatic: boolean, who: string, person: string): string {
  switch (kind) {
    case "started":
      return it.history.started(who);
    case "confirmed":
      return automatic ? it.history.confirmedAlone(person) : it.history.confirmed(who, person);
    case "rejected":
      return it.history.rejected(who, person);
    case "cancelled":
      return it.history.cancelled(who, person);
    case "withdrawn":
      return it.history.withdrawn(person);
    case "bonuses":
      return it.history.bonuses(who, person);
    case "finished":
      return it.history.finished;
    case "rules":
      return it.history.rules(who);
    default:
      throw new Error(`Voce della storia sconosciuta: ${kind}`);
  }
}
