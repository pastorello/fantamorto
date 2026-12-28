import type { Rules } from "@/features/leagues/rules";
import { it } from "@/messages/it";
import { isLocal } from "./person";
import type { Pick as TeamPick } from "./queries";

/** I nomi normali ancora in vita: il local ha un posto suo. */
export const countNames = (team: TeamPick[]) => team.filter(({ id, dead }) => !dead && !isLocal(id)).length;

/** Cosa manca alla squadra di chi guarda, una cosa alla volta. */
export function teamProgress(team: TeamPick[], rules: Rules): string {
  const alive = team.filter(({ dead }) => !dead);
  const missing = rules.namesPerTeam - countNames(team);
  if (missing > 0) return it.league.teamMissing(missing);
  if (rules.captainDoubles && !alive.some(({ isCaptain }) => isCaptain)) return it.league.teamNoCaptain;
  if (rules.cursedUnder40 && !alive.some(({ isCursed }) => isCursed)) return it.league.teamNoCursed;
  if (rules.localPerson && !alive.some(({ id }) => isLocal(id))) return it.league.teamNoLocal;
  return it.league.teamReady;
}
