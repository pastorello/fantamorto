import type { Rules } from "@/features/leagues/rules";
import { it } from "@/messages/it";

/** Cosa manca alla squadra di chi guarda. */
export function teamProgress(
  chosen: number,
  hasCaptain: boolean,
  rules: Pick<Rules, "namesPerTeam" | "captainDoubles">,
): string {
  const missing = rules.namesPerTeam - chosen;
  if (missing > 0) return it.league.teamMissing(missing);
  return rules.captainDoubles && !hasCaptain ? it.league.teamNoCaptain : it.league.teamReady;
}
