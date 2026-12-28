import "server-only";
import { createClient } from "@/lib/supabase/server";
import { isLocal } from "@/features/teams/person";
import { it } from "@/messages/it";

export const wikidataPage = (personId: string) => `https://www.wikidata.org/wiki/${personId}`;

export type Death = {
  id: string;
  personId: string;
  name: string;
  bornOn: string;
  status: "proposed" | "confirmed" | "rejected" | "cancelled" | "withdrawn";
  /** Null se il giorno non si sa ancora. */
  diedOn: string | null;
  /** Null per un local segnalato senza una pagina da citare. */
  source: { url: string; wikidata: boolean } | null;
  proposedAt: string;
  /** Null se ha deciso l'app, o se chi ha deciso non c'è più. */
  decidedBy: string | null;
  bonuses: { id: string; name: string; points: number }[];
};

export type Points = {
  playerId: string;
  eventId: string;
  personId: string;
  age: number;
  base: number;
  isCaptain: boolean;
  isCursed: boolean;
  total: number;
};

const COLUMNS = `id, person_id, status, died_on, source_url, proposed_at, decided_by,
  people (name, born_on), event_bonuses (league_bonuses (id, name, points, position))`;

/** I decessi della lega, dal più recente. Le proposte arrivano solo a chi amministra. */
export async function getDeaths(leagueId: string, status: Death["status"]): Promise<Death[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("death_events")
    .select(COLUMNS)
    .eq("league_id", leagueId)
    .eq("status", status)
    .order("died_on", { ascending: false, nullsFirst: true })
    .order("decided_at", { ascending: false });
  if (error) throw new Error(`Lettura dei decessi non riuscita: ${error.code}`);
  return data.map((row) => ({
    id: row.id,
    personId: row.person_id,
    name: row.people.name,
    bornOn: row.people.born_on,
    status: row.status,
    diedOn: row.died_on,
    source: row.source_url
      ? { url: row.source_url, wikidata: false }
      : isLocal(row.person_id)
        ? null
        : { url: wikidataPage(row.person_id), wikidata: true },
    proposedAt: row.proposed_at,
    decidedBy: row.decided_by,
    bonuses: row.event_bonuses
      .map(({ league_bonuses }) => league_bonuses)
      .sort((a, b) => a.position - b.position),
  }));
}

/** I punti di ogni giocatore per ogni decesso confermato: li calcola il database. */
export async function getPoints(leagueId: string): Promise<Points[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("league_points", { p_league: leagueId });
  if (error) throw new Error(`Lettura dei punti non riuscita: ${error.code}`);
  return data.map((row) => ({
    playerId: row.player_id,
    eventId: row.event_id,
    personId: row.person_id,
    age: row.age,
    base: row.base,
    isCaptain: row.captain,
    isCursed: row.cursed,
    total: row.points,
  }));
}

export async function getStandings(leagueId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("league_standings", { p_league: leagueId });
  if (error) throw new Error(`Lettura della classifica non riuscita: ${error.code}`);
  return data.map((row) => ({
    place: row.place,
    id: row.player_id,
    name: row.display_name ?? it.league.gone,
    points: row.points,
    deaths: row.deaths,
  }));
}
