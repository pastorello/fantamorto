import { LeagueBar } from "@/components/league-bar";
import { PersonRow, PersonRows } from "@/components/person-row";
import { PlayerRow } from "@/components/player-row";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { daysLeft } from "@/features/deaths/deadline";
import { PendingDeath } from "@/features/deaths/pending-death";
import { getDeaths, getPoints, getStandings, type Death } from "@/features/deaths/queries";
import type { League } from "@/features/leagues/queries";
import { ageOn } from "@/features/teams/person";
import { getAllPicks } from "@/features/teams/queries";
import { formatDate, formatList, todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";

/** La pagina di una lega avviata. */
export async function Standings({ league, viewerId }: { league: League; viewerId: string }) {
  const isAdmin = league.adminId === viewerId;
  const [standings, deaths, points, pending] = await Promise.all([
    getStandings(league.id),
    getDeaths(league.id, "confirmed"),
    getPoints(league.id),
    isAdmin && league.phase === "running" ? getDeaths(league.id, "proposed") : [],
  ]);
  const [last, ...others] = deaths;
  const winners = league.players
    .filter(({ id }) => points.some((one) => one.playerId === id && one.eventId === last?.id))
    .map(({ name }) => name);

  return (
    <Screen title={league.name} back="/" wikidata bar={<LeagueBar leagueId={league.id} current="standings" />}>
      {pending.length > 0 && <Pending league={league} deaths={pending} />}
      <section className={stack.group}>
        <h2 className="titoletto">{it.standings.title}</h2>
        <PersonRows ordered>
          {standings.map((player) => (
            <PlayerRow
              key={player.id}
              href={`/leghe/${league.id}/squadre/${player.id}`}
              name={player.id === viewerId ? it.league.you(player.name) : player.name}
              detail={it.standings.deaths(player.deaths)}
              isMine={player.id === viewerId}
              place={player.place}
              points={player.points}
              isFirst={player.place === 1 && player.points > 0}
            />
          ))}
        </PersonRows>
        <p className="tenue">{it.league.until(formatDate(league.rules.endsOn))}</p>
      </section>
      {last ? (
        <section className={stack.group}>
          <h2 className="titoletto">{it.standings.last}</h2>
          <Deaths leagueId={league.id} deaths={[last]} />
          <p className="tenue">{it.standings.pointsTo(formatList(winners))}</p>
        </section>
      ) : (
        <section className={stack.group}>
          <h2 className="titoletto">{it.standings.noneTitle}</h2>
          <p className="tenue">{it.standings.noneText}</p>
        </section>
      )}
      {others.length > 0 && (
        <section className={stack.group}>
          <h2 className="titoletto">{it.standings.others}</h2>
          <Deaths leagueId={league.id} deaths={others} />
        </section>
      )}
    </Screen>
  );
}

function Deaths({ leagueId, deaths }: { leagueId: string; deaths: Death[] }) {
  return (
    <PersonRows>
      {deaths.map((death) => (
        <PersonRow
          key={death.id}
          href={`/leghe/${leagueId}/decessi/${death.id}`}
          name={death.name}
          detail={it.death.diedOn(formatDate(death.diedOn!), ageOn(death.bornOn, death.diedOn!))}
          look="mourning"
        />
      ))}
    </PersonRows>
  );
}

async function Pending({ league, deaths }: { league: League; deaths: Death[] }) {
  const picks = await getAllPicks(league.id);
  const today = todayInRome();
  const { endsOn, bonuses } = league.rules;
  return deaths.map((death) => {
    const teams = picks.filter(({ personId }) => personId === death.personId).length;
    const age = it.pending.inTeams(ageOn(death.bornOn, death.diedOn ?? today), teams);
    return (
      <PendingDeath
        key={death.id}
        leagueId={league.id}
        eventId={death.id}
        name={death.name}
        detail={death.diedOn ? `${age} ${it.pending.date(formatDate(death.diedOn))}` : age}
        deadline={death.diedOn ? it.pending.daysLeft(daysLeft(death.proposedAt)) : it.pending.noDate}
        source={{ url: death.source.url, label: it.death.sourceWikidata }}
        dates={death.diedOn ? undefined : { min: league.startedOn!, max: today < endsOn ? today : endsOn }}
        bonuses={bonuses}
      />
    );
  });
}
