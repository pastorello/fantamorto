import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { getDeaths } from "@/features/deaths/queries";
import { ReportForm } from "@/features/deaths/report-form";
import { getLeague } from "@/features/leagues/queries";
import { isLocal } from "@/features/teams/person";
import { getAllPicks } from "@/features/teams/queries";
import { todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.report.title };

export default async function ReportPage({ params }: PageProps<"/leghe/[id]/segnala">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/segnala`);
  const league = await getLeague(id);
  if (league?.phase !== "running" || league.adminId !== viewer.id) notFound();

  const [picks, confirmed] = await Promise.all([getAllPicks(id), getDeaths(id, "confirmed")]);
  const done = new Set(confirmed.map(({ personId }) => personId));
  const people = [...new Map(picks.map(({ personId, name }) => [personId, name]))]
    .filter(([personId]) => !done.has(personId))
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, "it"));
  const today = todayInRome();
  const { endsOn, bonuses } = league.rules;

  return (
    <Screen title={it.report.title} back={`/leghe/${id}/regole`}>
      {people.length === 0 ? (
        <p>{it.report.nobody}</p>
      ) : (
        <>
          <p>{it.report.lead}</p>
          <ReportForm
            leagueId={id}
            people={people}
            dates={{ min: league.startedOn!, max: today < endsOn ? today : endsOn }}
            bonuses={bonuses}
            hasLocals={people.some(({ value }) => isLocal(value))}
          />
        </>
      )}
    </Screen>
  );
}
