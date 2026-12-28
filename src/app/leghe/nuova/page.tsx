import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { createLeague } from "@/features/leagues/actions";
import { LeagueForm } from "@/features/leagues/league-form";
import { proposedRules } from "@/features/leagues/rules";
import { todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.leagueForm.createTitle };

export default async function NewLeaguePage() {
  await requirePlayer("/leghe/nuova");
  return (
    <Screen title={it.leagueForm.createTitle} back="/">
      <LeagueForm
        action={createLeague}
        rules={proposedRules(todayInRome())}
        submit={it.leagueForm.create}
      />
    </Screen>
  );
}
