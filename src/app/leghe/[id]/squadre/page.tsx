import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeagueBar } from "@/components/league-bar";
import { PersonRows } from "@/components/person-row";
import { PlayerRow } from "@/components/player-row";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { getAllPicks } from "@/features/teams/queries";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.teams.title };

export default async function TeamsPage({ params }: PageProps<"/leghe/[id]/squadre">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/squadre`);
  const league = await getLeague(id);
  if (!league || !hasStarted(league.phase)) notFound();
  const picks = await getAllPicks(id);

  return (
    <Screen title={it.teams.title} back={`/leghe/${id}`} bar={<LeagueBar leagueId={id} current="teams" />}>
      <PersonRows>
        {league.players.map((player) => {
          const team = picks.filter(({ playerId }) => playerId === player.id);
          const captain = league.rules.captainDoubles && team.find(({ isCaptain }) => isCaptain);
          const names = it.teams.names(team.length);
          return (
            <PlayerRow
              key={player.id}
              href={`/leghe/${id}/squadre/${player.id}`}
              name={player.id === viewer.id ? it.league.you(player.name) : player.name}
              detail={captain ? `${names}, ${it.teams.captain(captain.name)}` : names}
              isMine={player.id === viewer.id}
            />
          );
        })}
      </PersonRows>
    </Screen>
  );
}
