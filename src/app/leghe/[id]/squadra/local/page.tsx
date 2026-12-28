import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { hasStarted, isBuilding } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { LocalForm } from "@/features/teams/local-form";
import { todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.local.title };

export default async function LocalPage({ params }: PageProps<"/leghe/[id]/squadra/local">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/squadra/local`);
  const league = await getLeague(id);
  if (league && hasStarted(league.phase)) redirect(`/leghe/${id}/squadre/${viewer.id}`);
  if (!league || !isBuilding(league.phase) || !league.rules.localPerson) notFound();

  return (
    <Screen title={it.local.title} back={`/leghe/${id}/squadra`}>
      <p>{it.local.lead}</p>
      <LocalForm leagueId={id} today={todayInRome()} />
    </Screen>
  );
}
