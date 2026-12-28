import { ButtonLink } from "@/components/button";
import { PersonRows } from "@/components/person-row";
import { PlayerRow } from "@/components/player-row";
import stack from "@/components/stack.module.css";
import type { League } from "@/features/leagues/queries";
import { getReview, getTeam, type Review } from "@/features/teams/queries";
import { it } from "@/messages/it";

type Props = { league: League; viewerId: string; isVoter: boolean };

/** Le squadre appena scoperte: la propria, con i nomi da sostituire, e quelle degli altri da guardare. */
export async function TeamsReview({ league, viewerId, isVoter }: Props) {
  const [review, team] = await Promise.all([getReview(league.id), getTeam(league.id, viewerId)]);
  const others = league.players.filter(({ id }) => id !== viewerId);
  const namesOf = (playerId: string) => review.filter((one) => one.playerId === playerId);
  const toReplace = team.some(({ dead }) => dead) || count(namesOf(viewerId), "rejected") > 0;
  const text = it.review;

  return (
    <>
      <section className={stack.group}>
        <h2 className="titoletto">{it.league.team}</h2>
        <p>{describeMine(namesOf(viewerId), league.rules.teamsVoted)}</p>
        <ButtonLink href={`/leghe/${league.id}/squadra`} variant={toReplace ? "primary" : "secondary"} wide>
          {it.league.seeTeam}
        </ButtonLink>
      </section>
      {others.length > 0 && (
        <section className={stack.group}>
          <h2 className="titoletto">{text.title}</h2>
          <p>{isVoter ? text.vote : text.onlyAdmin}</p>
          <PersonRows>
            {others.map((player) => (
              <PlayerRow
                key={player.id}
                href={`/leghe/${league.id}/squadre/${player.id}`}
                name={player.name}
                detail={describe(namesOf(player.id), isVoter)}
                isMine={false}
              />
            ))}
          </PersonRows>
        </section>
      )}
    </>
  );
}

const count = (names: Review[], status: Review["status"]) => names.filter((one) => one.status === status).length;

function describeMine(names: Review[], voted: boolean): string {
  const rejected = count(names, "rejected");
  if (rejected > 0) return it.review.mineRejected(rejected);
  if (count(names, "pending") > 0) return voted ? it.review.minePending : it.review.minePendingAdmin;
  return names.length > 0 ? it.review.mineApproved : it.review.empty;
}

function describe(names: Review[], isVoter: boolean): string {
  if (names.length === 0) return it.review.empty;
  const rejected = count(names, "rejected");
  const pending = count(names, "pending");
  const result = rejected > 0 ? it.review.rejected(rejected) : pending > 0 ? it.review.pending(pending) : it.review.approved;
  if (!isVoter) return result;
  return `${names.some(({ myVote }) => myVote === null) ? it.review.check : it.review.checked}. ${result}`;
}
