import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import rows from "@/components/rows.module.css";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { startLeague } from "@/features/leagues/actions";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { formatDate, todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";
import styles from "./start.module.css";

export const metadata: Metadata = { title: it.start.title };

export default async function StartPage({ params }: PageProps<"/leghe/[id]/avvia">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/avvia`);
  const league = await getLeague(id);
  if (league && hasStarted(league.phase)) redirect(`/leghe/${id}`);
  if (league?.phase !== "enrollment" || league.adminId !== viewer.id) notFound();

  const { namesPerTeam, startsOn } = league.rules;
  const unfinished = league.players.filter(({ ready }) => !ready);
  return (
    <Screen title={it.start.title} back={`/leghe/${id}`}>
      <h2 className="titolo">{league.name}</h2>
      {unfinished.length === 0 ? (
        <p>{it.start.allReady}</p>
      ) : (
        <section className={stack.group}>
          <h3 className="titoletto">{it.start.unfinished}</h3>
          <ul className={rows.rows}>
            {unfinished.map((player) => (
              <li key={player.id} className={rows.row}>
                <span className={`nome ${rows.main}`}>
                  {player.id === viewer.id ? it.league.you(player.name) : player.name}
                </span>
                <span className={styles.count}>{it.team.count(player.namesChosen ?? 0, namesPerTeam)}</span>
              </li>
            ))}
          </ul>
          <p>
            {it.start.unfinishedText} {league.rules.localPerson && it.start.unfinishedLocal}
          </p>
        </section>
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
        <ActionButton action={startLeague.bind(null, id)} wide>
          {it.start.confirm}
        </ActionButton>
        <ButtonLink href={`/leghe/${id}`} variant="text">
          {it.start.cancel}
        </ButtonLink>
      </div>
    </Screen>
  );
}
