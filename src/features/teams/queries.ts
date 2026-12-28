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
};

/** La squadra di un giocatore. Vuota anche quando il database la tiene nascosta a chi guarda. */
export async function getTeam(leagueId: string, playerId: string): Promise<Pick[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("picks")
    .select("is_captain, people (id, name, occupation, born_on, dead, died_on)")
    .eq("league_id", leagueId)
    .eq("player_id", playerId)
    .order("is_captain", { ascending: false })
    .order("picked_at");
  if (error) throw new Error(`Lettura della squadra non riuscita: ${error.code}`);
  return data.map(({ is_captain, people }) => ({
    id: people.id,
    name: people.name,
    occupation: people.occupation,
    bornOn: people.born_on,
    dead: people.dead,
    diedOn: people.died_on,
    isCaptain: is_captain,
  }));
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
