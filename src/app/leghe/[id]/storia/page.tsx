import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LeagueBar } from "@/components/league-bar";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { describe } from "@/features/history/describe";
import { getHistory } from "@/features/history/queries";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { formatDate, todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";
import styles from "./history.module.css";

export const metadata: Metadata = { title: it.history.title };

export default async function HistoryPage({ params }: PageProps<"/leghe/[id]/storia">) {
  const { id } = await params;
  await requirePlayer(`/leghe/${id}/storia`);
  const league = await getLeague(id);
  if (!league || !hasStarted(league.phase)) notFound();
  const history = await getHistory(id);

  return (
    <Screen
      title={it.history.title}
      back={`/leghe/${id}/regole`}
      wikidata
      bar={<LeagueBar leagueId={id} current="rules" />}
    >
      <p className="tenue">{it.history.lead}</p>
      <ol className={styles.list}>
        {history.map((row) => {
          const author = league.players.find((player) => player.id === row.authorId)?.name ?? null;
          const { text, lines } = describe({ ...row, author });
          const day = todayInRome(new Date(row.happenedAt));
          return (
            <li key={row.id} className={`${stack.group} ${styles.entry}`}>
              <time dateTime={day} className="dettaglio tenue">
                {formatDate(day)}
              </time>
              <p>{text}</p>
              {lines.map((line) => (
                <p key={line} className="dettaglio tenue">
                  {line}
                </p>
              ))}
            </li>
          );
        })}
      </ol>
    </Screen>
  );
}
