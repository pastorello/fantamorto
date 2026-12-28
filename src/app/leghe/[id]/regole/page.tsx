import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { updateLeague } from "@/features/leagues/actions";
import { LeagueForm } from "@/features/leagues/league-form";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.leagueForm.editTitle };

export default async function EditRulesPage({ params }: PageProps<"/leghe/[id]/regole">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/regole`);
  const league = await getLeague(id);
  if (!league || league.adminId !== viewer.id || hasStarted(league.phase)) notFound();

  return (
    <Screen title={it.leagueForm.editTitle} back={`/leghe/${id}`}>
      <LeagueForm
        action={updateLeague.bind(null, id)}
        name={league.name}
        rules={league.rules}
        submit={it.leagueForm.save}
      />
    </Screen>
  );
}
