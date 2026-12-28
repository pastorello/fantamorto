import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { startLeague } from "@/features/leagues/actions";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { getReview, getVoters } from "@/features/teams/queries";
import { formatDate, todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";
import styles from "../start.module.css";
import { Unfinished } from "../unfinished";

export const metadata: Metadata = { title: it.start.title };

export default async function StartPage({ params }: PageProps<"/leghe/[id]/avvia">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/avvia`);
  const league = await getLeague(id);
  if (league && hasStarted(league.phase)) redirect(`/leghe/${id}`);
  if (league?.phase !== "review" || league.adminId !== viewer.id) notFound();

  const { startsOn, teamsVoted } = league.rules;
  const [review, voters] = await Promise.all([getReview(id), getVoters(id)]);
  const pending = review.some(({ status }) => status === "pending");
  const complete = league.players.every(({ ready }) => ready) && review.every(({ status }) => status === "approved");
  const missing = league.players.filter((player) => voters.get(player.id) === false).map(({ id: playerId, name }) => (playerId === viewer.id ? it.league.you(name) : name));
  return (
    <Screen title={it.start.title} back={`/leghe/${id}`}>
      <h2 className="titolo">{league.name}</h2>
      {pending ? (
        <section className={stack.group}>
          <h3 className="titoletto">{it.start.pendingTitle}</h3>
          <p>{teamsVoted ? it.start.pendingVote : it.start.pendingAdmin}</p>
          {teamsVoted && missing.length > 0 && <p>{it.start.waitingFor(missing.join(", "))}</p>}
        </section>
      ) : complete ? (
        <p>{it.start.allReady}</p>
      ) : (
        <Unfinished league={league} viewerId={viewer.id} title={it.start.unfinished} text={it.start.unfinishedText} />
      )}
      {startsOn !== todayInRome() && <p>{it.start.early(formatDate(startsOn))}</p>}
      <section className={stack.group}>
        <h3 className="titoletto">{it.start.effectsTitle}</h3>
        <ul className={styles.effects}>
          {it.start.effects.map((effect) => (
            <li key={effect}>{effect}</li>
          ))}
        </ul>
      </section>
      <div className={`${stack.group} ${stack.push}`}>
        {!pending && (
          <ActionButton action={startLeague.bind(null, id)} wide>
            {it.start.confirm}
          </ActionButton>
        )}
        <ButtonLink href={`/leghe/${id}`} variant="text">
          {it.start.cancel}
        </ButtonLink>
      </div>
    </Screen>
  );
}
