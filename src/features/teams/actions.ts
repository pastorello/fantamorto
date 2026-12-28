"use server";

import { refresh } from "next/cache";
import type { FormState } from "@/components/form-state";
import { requirePlayer } from "@/features/auth/viewer";
import { explain } from "@/features/leagues/explain";
import { appSecret } from "@/lib/app-secret";
import { todayInRome } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getPerson, WikidataBusy, type Person } from "@/lib/wikidata";
import { it } from "@/messages/it";
import { PERSON_ID, refusal } from "./person";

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
