import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { removePlayer, transferAdmin } from "@/features/leagues/actions";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.player.title };

export default async function PlayerPage({ params }: PageProps<"/leghe/[id]/giocatori/[playerId]">) {
  const { id, playerId } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/giocatori/${playerId}`);
  const league = await getLeague(id);
  const player = league?.players.find((one) => one.id === playerId);
  if (!league || !player || league.adminId !== viewer.id || player.isAdmin || player.hasLeft) notFound();

  return (
    <Screen title={it.player.title} back={hasStarted(league.phase) ? `/leghe/${id}/regole` : `/leghe/${id}`}>
      <h2 className="titolo">{player.name}</h2>
      {!hasStarted(league.phase) && (
        <section className={stack.group}>
          <h3 className="titoletto">{it.player.removeTitle}</h3>
          <p>{it.player.removeText}</p>
          {league.inviteCode && <p className="dettaglio tenue">{it.player.removeCodeHint}</p>}
          <ActionButton action={removePlayer.bind(null, id, playerId)} variant="secondary" wide>
            {it.player.remove}
          </ActionButton>
        </section>
      )}
      <section className={stack.group}>
        <h3 className="titoletto">{it.player.transferTitle}</h3>
        <p>{it.player.transferText(player.name)}</p>
        <ActionButton action={transferAdmin.bind(null, id, playerId)} variant="secondary" wide>
          {it.player.transfer}
        </ActionButton>
      </section>
    </Screen>
  );
}
