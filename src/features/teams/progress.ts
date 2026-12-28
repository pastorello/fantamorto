import type { Rules } from "@/features/leagues/rules";
import { it } from "@/messages/it";
import { isLocal } from "./person";
import type { Local, Pick as TeamPick } from "./queries";

/** I nomi normali ancora in vita: il local ha un posto suo. */
export const countNames = (team: TeamPick[]) => team.filter(({ id, dead }) => !dead && !isLocal(id)).length;

/** Cosa manca alla squadra di chi guarda, una cosa alla volta. */
export function teamProgress(team: TeamPick[], locals: Local[], rules: Rules): string {
  const alive = team.filter(({ dead }) => !dead);
  const missing = rules.namesPerTeam - countNames(team);
  if (missing > 0) return it.league.teamMissing(missing);
  if (rules.captainDoubles && !alive.some(({ isCaptain }) => isCaptain)) return it.league.teamNoCaptain;
  if (rules.cursedUnder40 && !alive.some(({ isCursed }) => isCursed)) return it.league.teamNoCursed;
  if (rules.localPerson) {
    const answers = locals.find((local) => local.answers)?.answers;
    if (!answers) return it.league.teamNoLocal;
    if (answers.refused) return it.league.teamLocalRefused;
    if (answers.approvals < answers.voters) return it.league.teamLocalWaiting;
  }
  return it.league.teamReady;
}
