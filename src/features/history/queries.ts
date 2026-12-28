import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Le ultime 200 righe della storia, dalla più recente. */
export async function getHistory(leagueId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("league_log")
    .select("id, happened_at, kind, automatic, author_id, reason, details, people (name)")
    .eq("league_id", leagueId)
    .order("id", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Lettura della storia non riuscita: ${error.code}`);
  return data.map(({ people, author_id, happened_at, ...row }) => ({
    ...row,
    happenedAt: happened_at,
    authorId: author_id,
    person: people?.name ?? null,
  }));
}
