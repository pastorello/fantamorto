import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { changeRules } from "@/features/leagues/actions";
import { ChangeRulesForm } from "@/features/leagues/change-rules-form";
import { getLeague } from "@/features/leagues/queries";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.change.title };

export default async function ChangeRulesPage({ params }: PageProps<"/leghe/[id]/regole/cambia">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/regole/cambia`);
  const league = await getLeague(id);
  if (!league || league.adminId !== viewer.id || league.phase !== "running") notFound();
  return (
    <Screen title={it.change.title} back={`/leghe/${id}/regole`}>
      <p className="tenue">{it.change.lead}</p>
      <ChangeRulesForm action={changeRules.bind(null, id)} rules={league.rules} />
    </Screen>
  );
}
