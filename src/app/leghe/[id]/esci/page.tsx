import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { leaveLeague } from "@/features/leagues/actions";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.leave.title };

export default async function LeavePage({ params }: PageProps<"/leghe/[id]/esci">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/esci`);
  const league = await getLeague(id);
  if (!league) notFound();
  const started = hasStarted(league.phase);
  const others = league.players.filter((player) => player.id !== viewer.id && !player.hasLeft);
  const isAlone = others.length === 0;
  const rolePage = started ? `/leghe/${id}/regole` : `/leghe/${id}`;

  return (
    <Screen title={it.leave.title} back={rolePage}>
      <h2 className="titolo">{league.name}</h2>
      {league.adminId === viewer.id && !isAlone ? (
        <>
          <p>{it.leave.admin}</p>
          <ButtonLink href={rolePage} variant="secondary" wide>
            {it.player.transferTitle}
          </ButtonLink>
        </>
      ) : (
        <>
          <p>{isAlone ? it.leave.alone : started ? it.leave.after : it.leave.before}</p>
          <ActionButton action={leaveLeague.bind(null, id)} variant="secondary" wide>
            {isAlone ? it.leave.remove : it.leave.confirm}
          </ActionButton>
        </>
      )}
    </Screen>
  );
}
