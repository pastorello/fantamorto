import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeagueBar } from "@/components/league-bar";
import { PersonRow, PersonRows } from "@/components/person-row";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { getDeaths, getPoints } from "@/features/deaths/queries";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { ageOn, isLocal, worthToday } from "@/features/teams/person";
import { getTeam } from "@/features/teams/queries";
import { formatDate, todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.teams.title };

export default async function PlayerTeamPage({ params }: PageProps<"/leghe/[id]/squadre/[playerId]">) {
  const { id, playerId } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/squadre/${playerId}`);
  const league = await getLeague(id);
  const player = league?.players.find((one) => one.id === playerId);
  if (!league || !player || !hasStarted(league.phase)) notFound();

  const [team, deaths, allPoints] = await Promise.all([
    getTeam(id, playerId),
    getDeaths(id, "confirmed"),
    getPoints(id),
  ]);
  const { rules } = league;
  const today = todayInRome();
  const points = allPoints.filter((one) => one.playerId === playerId);
  const total = points.reduce((sum, one) => sum + one.total, 0);
  const isMine = playerId === viewer.id;

  return (
    <Screen
      title={isMine ? it.team.title : it.teams.of(player.name)}
      back={`/leghe/${id}/squadre`}
      wikidata
      bar={<LeagueBar leagueId={id} current="teams" />}
    >
      <p className="titoletto">{it.teams.total(total)}</p>
      {team.length === 0 ? (
        <p>{it.teams.none}</p>
      ) : (
        <PersonRows>
          {team.map((person) => {
            const isCaptain = rules.captainDoubles && person.isCaptain;
            const isCursed = rules.cursedUnder40 && person.isCursed;
            const known = isLocal(person.id) ? it.team.local : person.occupation;
            const death = deaths.find(({ personId }) => personId === person.id);
            const won = points.find(({ eventId }) => eventId === death?.id);
            if (death?.diedOn && won) {
              return (
                <PersonRow
                  key={person.id}
                  href={`/leghe/${id}/decessi/${death.id}`}
                  name={person.name}
                  detail={it.death.diedOn(formatDate(death.diedOn), won.age)}
                  points={won.total}
                  isCaptain={isCaptain}
                  isCursed={isCursed}
                  look="mourning"
                />
              );
            }
            const age = it.team.age(ageOn(person.bornOn, today));
            return (
              <PersonRow
                key={person.id}
                name={person.name}
                detail={known ? `${age}, ${known}` : age}
                points={worthToday(person, today, rules)}
                isCaptain={isCaptain}
                isCursed={isCursed}
              />
            );
          })}
        </PersonRows>
      )}
      <p className="dettaglio tenue">{it.teams.worth}</p>
    </Screen>
  );
}
