"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form-state";
import { getViewer, requirePlayer } from "@/features/auth/viewer";
import { getStandings } from "@/features/deaths/queries";
import { cleanText } from "@/lib/clean-text";
import { todayInRome } from "@/lib/dates";
import { withNext } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";
import { it } from "@/messages/it";
import { explain } from "./explain";
import { parseInviteCode } from "./invite-code";
import { invitePath, joinWithCode, rememberInvite } from "./pending-invite";
import { getInvite } from "./queries";
import { parseLeague, parseRuleChange, proposedRules, type LeagueErrors, type LeagueInput } from "./rules";

// Chi può fare cosa, e in quale fase, lo decide il database: qui si traducono solo le risposte.

export type LeagueFormState = { errors?: LeagueErrors; error?: string };
export type PreviewRow = {
  id: string;
  name: string;
  place: number;
  points: number;
  /** Come sta adesso, se cambia. */
  was?: { place: number; points: number };
};
export type ChangeRulesState = LeagueFormState & { preview?: PreviewRow[]; reasonError?: string };

const toArgs = (league: LeagueInput) => ({
  p_name: league.name,
  p_names_per_team: league.namesPerTeam,
  // I tipi generati non dicono che questo argomento può essere null.
  p_fixed_points: league.fixedPoints as number,
  p_captain_doubles: league.captainDoubles,
  p_repeated_names: league.repeatedNames,
  p_starts_on: league.startsOn,
  p_ends_on: league.endsOn,
  p_bonuses: league.bonuses,
  p_cursed_under_40: league.cursedUnder40,
  p_local_person: league.localPerson,
  p_notes: league.notes ?? undefined,
  p_teams_voted: league.teamsVoted,
});

export async function createLeague(_: LeagueFormState, form: FormData): Promise<LeagueFormState> {
  await requirePlayer("/leghe/nuova");
  const parsed = parseLeague(form, todayInRome());
  if ("errors" in parsed) return parsed;

  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("create_league", toArgs(parsed.league));
  if (error) return { error: explain("Creazione della lega", error) };
  redirect(`/leghe/${id}`);
}

export async function updateLeague(
  id: string,
  _: LeagueFormState,
  form: FormData,
): Promise<LeagueFormState> {
  await requirePlayer(`/leghe/${id}/regole`);
  const parsed = parseLeague(form, todayInRome());
  if ("errors" in parsed) return parsed;

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_league", { p_league: id, ...toArgs(parsed.league) });
  if (error) return { error: explain("Modifica della lega", error) };
  redirect(`/leghe/${id}`);
}

/** A lega avviata. Con `intent` «save» salva, altrimenti mostra solo come cambierebbe la classifica. */
export async function changeRules(
  id: string,
  _: ChangeRulesState,
  form: FormData,
): Promise<ChangeRulesState> {
  await requirePlayer(`/leghe/${id}/regole/cambia`);
  const parsed = parseRuleChange(form);
  if ("errors" in parsed) return parsed;
  const { change } = parsed;
  const args = {
    p_league: id,
    p_fixed_points: change.fixedPoints as number,
    p_captain_doubles: change.captainDoubles,
    p_ends_on: change.endsOn,
    p_bonuses: change.bonuses,
    p_cursed_under_40: change.cursedUnder40,
  };

  const supabase = await createClient();
  const [now, { data, error }] = await Promise.all([getStandings(id), supabase.rpc("preview_rules", args)]);
  if (error) return { error: explain("Anteprima delle regole", error) };
  const preview = data.map((row) => {
    const was = now.find((player) => player.id === row.player_id);
    const changed = was && (was.place !== row.place || was.points !== row.points);
    return {
      id: row.player_id,
      name: row.display_name ?? it.league.gone,
      place: row.place,
      points: row.points,
      was: changed ? { place: was.place, points: was.points } : undefined,
    };
  });
  if (form.get("intent") !== "save") return { preview };

  const reason = cleanText(form.get("reason"), 2, 200);
  if (!reason) return { preview, reasonError: it.errors.reason };
  const saved = await supabase.rpc("change_rules", {
    ...args,
    p_notes: change.notes ?? undefined,
    p_reason: reason,
  });
  if (saved.error) return { preview, error: explain("Cambio delle regole", saved.error) };
  redirect(`/leghe/${id}`);
}

export async function openEnrollment(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}`);
  const { error } = await (await createClient()).rpc("open_enrollment", { p_league: id });
  if (error) return { error: explain("Apertura delle iscrizioni", error) };
  refresh();
  return {};
}

/** Chiude le iscrizioni e mostra le squadre a tutta la lega, che le deve approvare. */
export async function revealTeams(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}/scopri`);
  const { error } = await (await createClient()).rpc("reveal_teams", { p_league: id });
  if (error) return { error: explain("Scoperta delle squadre", error) };
  redirect(`/leghe/${id}`);
}

export async function startLeague(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}/avvia`);
  const { error } = await (await createClient()).rpc("start_league", { p_league: id });
  if (error) return { error: explain("Avvio della lega", error) };
  redirect(`/leghe/${id}`);
}

/** Una lega nuova con le stesse regole. Le date sono quelle proposte a chi ne crea una. */
export async function repeatLeague(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}`);
  const { startsOn, endsOn } = proposedRules(todayInRome());
  const { data: newId, error } = await (
    await createClient()
  ).rpc("repeat_league", { p_league: id, p_starts_on: startsOn, p_ends_on: endsOn });
  if (error) return { error: explain("Nuova lega dalla precedente", error) };
  redirect(`/leghe/${newId}`);
}

export async function leaveLeague(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}/esci`);
  const { error } = await (await createClient()).rpc("leave_league", { p_league: id });
  if (error) return { error: explain("Uscita dalla lega", error) };
  redirect("/");
}

export async function disableInvite(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}`);
  const { error } = await (await createClient()).rpc("disable_invite", { p_league: id });
  if (error) return { error: explain("Disattivazione del codice", error) };
  refresh();
  return {};
}

export async function renewInvite(id: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}`);
  const { error } = await (await createClient()).rpc("renew_invite", { p_league: id });
  if (error) return { error: explain("Nuovo codice", error) };
  refresh();
  return {};
}

export async function removePlayer(id: string, playerId: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}`);
  const { error } = await (
    await createClient()
  ).rpc("remove_player", { p_league: id, p_player: playerId });
  if (error) return { error: explain("Rimozione di una persona", error) };
  redirect(`/leghe/${id}`);
}

export async function transferAdmin(id: string, playerId: string): Promise<FormState> {
  await requirePlayer(`/leghe/${id}`);
  const { error } = await (
    await createClient()
  ).rpc("transfer_admin", { p_league: id, p_player: playerId });
  if (error) return { error: explain("Passaggio del ruolo", error) };
  redirect(`/leghe/${id}`);
}

export async function findInvite(_: FormState, form: FormData): Promise<FormState> {
  const typed = String(form.get("code") ?? "");
  const code = parseInviteCode(typed);
  if (!code) return { error: it.errors.inviteFormat, value: typed };
  if (!(await getInvite(code))) return { error: it.errors.inviteUnknown, value: typed };
  redirect(invitePath(code));
}

export async function acceptInvite(typed: string): Promise<FormState> {
  const code = parseInviteCode(typed);
  if (!code) return { error: it.errors.inviteFormat };
  const viewer = await getViewer();
  if (!viewer?.displayName) {
    await rememberInvite(code);
    redirect(withNext(viewer ? "/nome" : "/accedi", invitePath(code)));
  }
  redirect(await joinWithCode(code));
}
