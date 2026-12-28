"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form-state";
import { requirePlayer } from "@/features/auth/viewer";
import { explain } from "@/features/leagues/explain";
import { appSecret } from "@/lib/app-secret";
import { cleanText } from "@/lib/clean-text";
import { parseDate, todayInRome } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getPerson, WikidataBusy, type Person } from "@/lib/wikidata";
import { it } from "@/messages/it";
import { ADULT, ageOn, PERSON_ID, refusal } from "./person";

const teamPath = (leagueId: string) => `/leghe/${leagueId}/squadra`;

/** Rilegge la persona da Wikidata: ciò che arriva dal browser è solo il suo identificativo. */
export async function addPick(leagueId: string, personId: string): Promise<FormState> {
  await requirePlayer(teamPath(leagueId));
  if (!PERSON_ID.test(personId)) return { error: it.errors.generic };

  let person: Person | null;
  try {
    person = await getPerson(personId);
  } catch (error) {
    if (error instanceof WikidataBusy) return { error: it.errors.wikidataBusy };
    throw error;
  }
  if (!person) return { error: it.errors.generic };
  const refused = refusal(person, todayInRome());
  if (refused) return { error: it.search.refusals[refused] };

  const supabase = await createClient();
  const saved = await supabase.rpc("save_person", { p_secret: appSecret(), p_person: person });
  if (saved.error) return { error: explain("Salvataggio di un personaggio", saved.error) };
  const { error } = await supabase.rpc("add_pick", {
    p_league: leagueId,
    // Se la voce è stata unita a un'altra, Wikidata risponde con quella nuova.
    p_person: person.id,
  });
  if (error) return { error: explain("Scelta di un nome", error) };
  refresh();
  return {};
}

export async function removePick(leagueId: string, personId: string): Promise<FormState> {
  await requirePlayer(teamPath(leagueId));
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_pick", { p_league: leagueId, p_person: personId });
  if (error) return { error: explain("Rimozione di un nome", error) };
  refresh();
  return {};
}

export async function chooseCaptain(leagueId: string, personId: string): Promise<FormState> {
  await requirePlayer(teamPath(leagueId));
  const supabase = await createClient();
  const { error } = await supabase.rpc("choose_captain", { p_league: leagueId, p_person: personId });
  if (error) return { error: explain("Scelta del capitano", error) };
  refresh();
  return {};
}

export async function chooseCursed(leagueId: string, personId: string): Promise<FormState> {
  await requirePlayer(teamPath(leagueId));
  const supabase = await createClient();
  const { error } = await supabase.rpc("choose_cursed", { p_league: leagueId, p_person: personId });
  if (error) return { error: explain("Scelta della morte maledetta", error) };
  refresh();
  return {};
}

export type LocalState = { errors?: Partial<Record<"name" | "bornOn", string>>; error?: string };

export async function proposeLocal(leagueId: string, _: LocalState, form: FormData): Promise<LocalState> {
  await requirePlayer(`${teamPath(leagueId)}/local`);
  const today = todayInRome();
  const name = cleanText(form.get("name"), 2, 60);
  const bornOn = parseDate(form.get("bornOn"));
  const isDate = bornOn && bornOn >= "1900-01-01" && bornOn <= today;
  const errors: LocalState["errors"] = {};
  if (!name) errors.name = it.errors.localName;
  if (!isDate) errors.bornOn = it.errors.bornOn;
  else if (ageOn(bornOn, today) < ADULT) errors.bornOn = it.errors.personMinor;
  if (!name || !bornOn || Object.keys(errors).length > 0) return { errors };

  const supabase = await createClient();
  const { error } = await supabase.rpc("propose_local", { p_league: leagueId, p_name: name, p_born_on: bornOn });
  if (error) return { error: explain("Proposta di un local", error) };
  redirect(teamPath(leagueId));
}

export type VoteState = FormState & { saved?: boolean };

/** Una risposta sola per la squadra intera. `people` sono i nomi che la pagina mostrava. */
export async function voteTeam(
  leagueId: string,
  playerId: string,
  people: string[],
  _: VoteState,
  form: FormData,
): Promise<VoteState> {
  await requirePlayer(`/leghe/${leagueId}/squadre/${playerId}`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("vote_team", {
    p_league: leagueId,
    p_player: playerId,
    p_people: people,
    p_rejected: form.getAll("rejected").map(String),
  });
  if (error) return { error: explain("Risposta su una squadra", error) };
  refresh();
  return { saved: true };
}
