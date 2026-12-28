import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { cancelDeath, changeBonuses } from "@/features/deaths/actions";
import { BonusesForm, CancelForm } from "@/features/deaths/correct-forms";
import { getDeaths } from "@/features/deaths/queries";
import { getLeague } from "@/features/leagues/queries";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.correct.title };

export default async function CorrectPage({ params }: PageProps<"/leghe/[id]/decessi/[eventId]/correggi">) {
  const { id, eventId } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/decessi/${eventId}/correggi`);
  const league = await getLeague(id);
  if (!league || league.adminId !== viewer.id || league.phase !== "running") notFound();
  const death = (await getDeaths(id, "confirmed")).find((one) => one.id === eventId);
  if (!death) notFound();
  const { bonuses } = league.rules;

  return (
    <Screen title={it.correct.title} back={`/leghe/${id}/decessi/${eventId}`}>
      <p className="nome">{death.name}</p>
      {bonuses.length > 0 && (
        <section className={stack.group}>
          <h2 className="titoletto">{it.correct.bonuses}</h2>
          <BonusesForm
            action={changeBonuses.bind(null, id, eventId)}
            bonuses={bonuses}
            chosen={death.bonuses.map((bonus) => bonus.id)}
          />
        </section>
      )}
      <section className={stack.group}>
        <h2 className="titoletto">{it.correct.cancelTitle}</h2>
        <p className="tenue">{it.correct.cancelText}</p>
        <CancelForm action={cancelDeath.bind(null, id, eventId)} />
      </section>
    </Screen>
  );
}
