import "server-only";
import { it } from "@/messages/it";

const reasons: Record<string, string> = {
  not_admin: it.errors.notAdmin,
  already_started: it.errors.alreadyStarted,
  not_enrolling: it.errors.notEnrolling,
  not_member: it.errors.notMember,
  person_dead: it.errors.personDead,
  person_minor: it.errors.personMinor,
  already_picked: it.errors.alreadyPicked,
  not_available: it.errors.notAvailable,
  team_full: it.errors.teamFull,
  teams_too_big: it.errors.teamsTooBig,
  names_repeated: it.errors.namesRepeated,
  not_reviewing: it.errors.notReviewing,
  not_voter: it.errors.notVoter,
  team_revealed: it.errors.teamRevealed,
  teams_pending: it.errors.teamsPending,
  local_chosen: it.errors.localChosen,
  local_off: it.errors.localOff,
  local_already: it.errors.localAlready,
  invalid_local: it.errors.localName,
  not_under_40: it.errors.notUnder40,
  still_admin: it.errors.stillAdmin,
  not_finished: it.errors.notFinished,
  already_repeated: it.errors.alreadyRepeated,
  end_in_past: it.errors.endInPast,
  not_running: it.errors.notRunning,
  already_decided: it.errors.alreadyDecided,
  already_confirmed: it.errors.alreadyConfirmed,
  nothing_changed: it.errors.nothingChanged,
  reason_missing: it.errors.reason,
  date_missing: it.errors.dateMissing,
  out_of_season: it.errors.outOfSeason,
};

/** Traduce il rifiuto del database. Quelli imprevisti finiscono nei log, senza dati personali. */
export function explain(action: string, error: { code: string; message: string }): string {
  const reason = reasons[error.message];
  if (!reason) console.error(`${action}: non riuscito`, error.code);
  return reason ?? it.errors.generic;
}
