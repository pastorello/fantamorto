import "server-only";
import { cache } from "react";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { it } from "@/messages/it";
import type { Bonus, Rules, SavedBonus } from "./rules";

export type Phase = Database["public"]["Enums"]["league_phase"];
export type Player = {
  id: string;
  name: string;
  isAdmin: boolean;
  /** È uscito a lega avviata: resta in classifica, senza nome. */
  hasLeft: boolean;
  ready: boolean;
  /** Null se chi guarda non può saperlo. */
  namesChosen: number | null;
};
export type League = {
  id: string;
  name: string;
  phase: Phase;
  adminId: string;
  /** Il giorno dell’avvio vero. Null prima. */
  startedOn: string | null;
  rules: Rules<SavedBonus>;
  players: Player[];
  /** Null se il codice è disattivato, o se chi guarda non amministra la lega. */
  inviteCode: string | null;
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type RulesRow = {
  names_per_team: number;
  fixed_points: number | null;
  captain_doubles: boolean;
  repeated_names: boolean;
  cursed_under_40: boolean;
  local_person: boolean;
  teams_voted: boolean;
  notes?: string | null;
  starts_on: string;
  ends_on: string;
};

const toRules = <B extends Bonus>(row: RulesRow, bonuses: B[]): Rules<B> => ({
  namesPerTeam: row.names_per_team,
  fixedPoints: row.fixed_points,
  captainDoubles: row.captain_doubles,
  repeatedNames: row.repeated_names,
  cursedUnder40: row.cursed_under_40,
  localPerson: row.local_person,
  teamsVoted: row.teams_voted,
  startsOn: row.starts_on,
  endsOn: row.ends_on,
  bonuses,
  notes: row.notes ?? null,
});

/** Le leghe di chi guarda: le altre le nasconde il database. */
export async function getMyLeagues() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leagues")
    .select("id, name, phase, death_events (status)")
    .eq("death_events.status", "proposed")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Lettura delle leghe non riuscita: ${error.code}`);
  // Le proposte il database le dà solo a chi amministra.
  return data.map(({ death_events, ...league }) => ({ ...league, pending: death_events.length }));
}

/** Le leghe che questa persona amministra e in cui gioca ancora qualcun altro. */
export async function getLeaguesToHandOver(playerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leagues")
    .select("id, name, phase, memberships!memberships_league_id_fkey!inner (player_id)")
    .eq("admin_id", playerId)
    .neq("memberships.player_id", playerId)
    .is("memberships.left_at", null);
  if (error) throw new Error(`Lettura delle leghe amministrate non riuscita: ${error.code}`);
  return data;
}

/** Le leghe ripetute da chi amministrava, che aspettano chi guarda. */
export async function getRepeatedLeagues() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("repeated_leagues");
  if (error) throw new Error(`Lettura delle leghe ripetute non riuscita: ${error.code}`);
  return data.map((row) => ({ name: row.league_name, admin: row.admin_name, code: row.code }));
}

/** Null se la lega non esiste o chi guarda non ne fa parte: da fuori le due cose sono uguali. */
export const getLeague = cache(async (id: string): Promise<League | null> => {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const [league, players] = await Promise.all([
    supabase
      .from("leagues")
      .select(
        `id, name, phase, admin_id, started_on,
        league_rules (names_per_team, fixed_points, captain_doubles, repeated_names, starts_on, ends_on,
          cursed_under_40, local_person, teams_voted, notes),
        league_bonuses (id, name, points, description),
        league_invites (code)`,
      )
      .eq("id", id)
      .order("version", { referencedTable: "league_rules", ascending: false })
      .limit(1, { referencedTable: "league_rules" })
      .order("position", { referencedTable: "league_bonuses" })
      .maybeSingle(),
    supabase.rpc("league_players", { p_league: id }),
  ]);
  const error = league.error ?? players.error;
  if (error || !players.data) throw new Error(`Lettura della lega non riuscita: ${error?.code}`);
  if (!league.data) return null;

  const { league_rules, league_bonuses, league_invites, ...row } = league.data;
  return {
    id: row.id,
    name: row.name,
    phase: row.phase,
    adminId: row.admin_id,
    startedOn: row.started_on,
    rules: toRules(league_rules[0], league_bonuses),
    players: players.data.map((player) => ({
      id: player.player_id,
      name: player.display_name ?? it.league.gone,
      hasLeft: player.display_name === null,
      isAdmin: player.is_admin,
      ready: player.ready,
      namesChosen: player.names_chosen,
    })),
    inviteCode: league_invites?.code ?? null,
  };
});

/** Ciò che vede chi ha il codice, anche senza essere entrato. Null se il codice non vale. */
export const getInvite = cache(async (code: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("invite_preview", { p_code: code }).maybeSingle();
  if (error) throw new Error(`Lettura dell'invito non riuscita: ${error.code}`);
  return (
    data && {
      league: data.league_name,
      admin: data.admin_name,
      rules: toRules(data, data.bonuses as Bonus[]),
    }
  );
});
