import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { LeagueBar } from "@/components/league-bar";
import { PersonRow, PersonRows } from "@/components/person-row";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { getDeaths, getPoints } from "@/features/deaths/queries";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague, type League, type Player } from "@/features/leagues/queries";
import { ageOn, isLocal, worthToday } from "@/features/teams/person";
import { getReview, getTeam, getVoters } from "@/features/teams/queries";
import { VoteForm } from "@/features/teams/vote-form";
import { formatDate, todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.teams.title };

export default async function PlayerTeamPage({ params }: PageProps<"/leghe/[id]/squadre/[playerId]">) {
  const { id, playerId } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/squadre/${playerId}`);
  const league = await getLeague(id);
  const player = league?.players.find((one) => one.id === playerId);
  if (!league || !player) notFound();
  if (league.phase === "review") return <TeamToReview league={league} player={player} viewerId={viewer.id} />;
  if (!hasStarted(league.phase)) notFound();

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

/** Le squadre sono scoperte ma la lega non è partita: chi deve approvarle risponde qui. */
async function TeamToReview({ league, player, viewerId }: { league: League; player: Player; viewerId: string }) {
  if (player.id === viewerId) redirect(`/leghe/${league.id}/squadra`);
  const [team, review, voters] = await Promise.all([
    getTeam(league.id, player.id),
    getReview(league.id),
    getVoters(league.id),
  ]);
  const { rules } = league;
  const today = todayInRome();
  const names = team.map((person) => {
    const answer = review.find((one) => one.playerId === player.id && one.personId === person.id);
    const known = isLocal(person.id) ? it.team.local : person.occupation;
    return {
      id: person.id,
      name: person.name,
      about: [it.team.age(ageOn(person.bornOn, today)), known].filter(Boolean).join(", "),
      status: answer ? it.review.status[answer.status] : it.review.dead,
      isCaptain: rules.captainDoubles && person.isCaptain,
      isCursed: rules.cursedUnder40 && person.isCursed,
      canVote: answer !== undefined,
      isRejected: answer?.myVote === false,
    };
  });

  return (
    <Screen title={it.teams.of(player.name)} back={`/leghe/${league.id}`} wikidata>
      {names.length === 0 ? (
        <p>{it.review.empty}</p>
      ) : voters.has(viewerId) && review.some(({ playerId }) => playerId === player.id) ? (
        <VoteForm leagueId={league.id} playerId={player.id} names={names} />
      ) : (
        <>
          <PersonRows>
            {names.map(({ id, name, about, status, isCaptain, isCursed }) => (
              <PersonRow
                key={id}
                name={name}
                detail={`${about}, ${status}`}
                isCaptain={isCaptain}
                isCursed={isCursed}
              />
            ))}
          </PersonRows>
          {!voters.has(viewerId) && <p className="tenue">{it.review.onlyAdmin}</p>}
        </>
      )}
    </Screen>
  );
}
