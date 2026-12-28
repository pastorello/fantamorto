import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { revealTeams } from "@/features/leagues/actions";
import { getLeague } from "@/features/leagues/queries";
import { it } from "@/messages/it";
import styles from "../start.module.css";
import { Unfinished } from "../unfinished";

export const metadata: Metadata = { title: it.reveal.title };

export default async function RevealPage({ params }: PageProps<"/leghe/[id]/scopri">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/scopri`);
  const league = await getLeague(id);
  if (!league || league.adminId !== viewer.id || league.phase === "preparation") notFound();
  if (league.phase !== "enrollment") redirect(`/leghe/${id}`);

  const text = it.reveal;
  return (
    <Screen title={text.title} back={`/leghe/${id}`}>
      <h2 className="titolo">{league.name}</h2>
      {league.players.every(({ ready }) => ready) ? (
        <p>{text.allReady}</p>
      ) : (
        <Unfinished league={league} viewerId={viewer.id} title={text.unfinished} text={text.unfinishedText} />
      )}
      <section className={stack.group}>
        <h3 className="titoletto">{text.effectsTitle}</h3>
        <ul className={styles.effects}>
          {text.effects.map((effect) => (
            <li key={effect}>{effect}</li>
          ))}
        </ul>
        <p>{league.rules.teamsVoted ? text.byVote : text.byAdmin}</p>
      </section>
      <div className={`${stack.group} ${stack.push}`}>
        <ActionButton action={revealTeams.bind(null, id)} wide>
          {text.confirm}
        </ActionButton>
        <ButtonLink href={`/leghe/${id}`} variant="text">
          {text.cancel}
        </ButtonLink>
      </div>
    </Screen>
  );
}
