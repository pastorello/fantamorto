import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Pick = {
  id: string;
  name: string;
  occupation: string | null;
  bornOn: string;
  dead: boolean;
  diedOn: string | null;
  isCaptain: boolean;
  isCursed: boolean;
};

/** La squadra di un giocatore. Vuota anche quando il database la tiene nascosta a chi guarda. */
export async function getTeam(leagueId: string, playerId: string): Promise<Pick[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("picks")
    .select("is_captain, is_cursed, people (id, name, occupation, born_on, dead, died_on)")
    .eq("league_id", leagueId)
    .eq("player_id", playerId)
    .order("is_captain", { ascending: false })
    .order("picked_at");
  if (error) throw new Error(`Lettura della squadra non riuscita: ${error.code}`);
  return data.map(({ is_captain, is_cursed, people }) => ({
    id: people.id,
    name: people.name,
    occupation: people.occupation,
    bornOn: people.born_on,
    dead: people.dead,
    diedOn: people.died_on,
    isCaptain: is_captain,
    isCursed: is_cursed,
  }));
}

export type Verdict = "approved" | "rejected" | "pending";
export type Review = {
  playerId: string;
  personId: string;
  status: Verdict;
  /** Cosa ha risposto chi guarda. Null se non ha ancora risposto. */
  myVote: boolean | null;
};

/** Com'è messo ogni nome ancora in vita, mentre le squadre si approvano. Vuoto nelle altre fasi. */
export async function getReview(leagueId: string): Promise<Review[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("league_review", { p_league: leagueId });
  if (error) throw new Error(`Lettura delle approvazioni non riuscita: ${error.code}`);
  return data.map((row) => ({
    playerId: row.player_id,
    personId: row.person_id,
    status: row.status as Verdict,
    myVote: row.my_vote,
  }));
}

/** Chi deve approvare le squadre, e se ha già risposto su tutte. */
export async function getVoters(leagueId: string): Promise<Map<string, boolean>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("review_voters", { p_league: leagueId });
  if (error) throw new Error(`Lettura di chi approva non riuscita: ${error.code}`);
  return new Map(data.map((row) => [row.player_id, row.done]));
}

/** Tra queste persone, quelle già prese da un altro dove i nomi ripetuti sono vietati. */
export async function getTaken(leagueId: string, ids: string[]): Promise<Set<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("taken_people", { p_league: leagueId, p_people: ids });
  if (error) throw new Error(`Controllo dei nomi presi non riuscito: ${error.code}`);
  return new Set(data);
}

/** Tutti i nomi in gioco dopo l'avvio, con chi li ha scelti. */
export async function getAllPicks(leagueId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("picks")
    .select("player_id, is_captain, people (id, name)")
    .eq("league_id", leagueId);
  if (error) throw new Error(`Lettura delle squadre non riuscita: ${error.code}`);
  return data.map(({ player_id, is_captain, people }) => ({
    playerId: player_id,
    isCaptain: is_captain,
    personId: people.id,
    name: people.name,
  }));
}
