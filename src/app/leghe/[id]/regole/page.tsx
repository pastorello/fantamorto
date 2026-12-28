import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { LeagueBar } from "@/components/league-bar";
import rows from "@/components/rows.module.css";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { updateLeague } from "@/features/leagues/actions";
import { LeagueForm } from "@/features/leagues/league-form";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague, type League } from "@/features/leagues/queries";
import { RulesList } from "@/features/leagues/rules-list";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.league.rules };

export default async function RulesPage({ params }: PageProps<"/leghe/[id]/regole">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/regole`);
  const league = await getLeague(id);
  if (!league) notFound();
  const isAdmin = league.adminId === viewer.id;
  if (hasStarted(league.phase)) return <Rules league={league} isAdmin={isAdmin} />;
  if (!isAdmin) notFound();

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

/** A lega avviata le regole le leggono tutti. */
function Rules({ league, isAdmin }: { league: League; isAdmin: boolean }) {
  const others = league.players.filter((player) => !player.isAdmin && !player.hasLeft);
  return (
    <Screen title={it.league.rules} back={`/leghe/${league.id}`} bar={<LeagueBar leagueId={league.id} current="rules" />}>
      <RulesList rules={{ ...league.rules, startsOn: league.startedOn ?? league.rules.startsOn }} />
      <div className={stack.group}>
        <ButtonLink href={`/leghe/${league.id}/storia`} variant="secondary" wide>
          {it.history.title}
        </ButtonLink>
        {isAdmin && league.phase === "running" && (
          <>
            <ButtonLink href={`/leghe/${league.id}/segnala`} variant="secondary" wide>
              {it.report.title}
            </ButtonLink>
            <ButtonLink href={`/leghe/${league.id}/regole/cambia`} variant="secondary" wide>
              {it.change.title}
            </ButtonLink>
          </>
        )}
      </div>
      {isAdmin && others.length > 0 && (
        <section className={stack.group}>
          <h2 className="titoletto">{it.player.transferTitle}</h2>
          <ul className={rows.rows}>
            {others.map(({ id, name }) => (
              <li key={id} className={rows.row}>
                <span className={`nome ${rows.main}`}>{name}</span>
                <ButtonLink
                  href={`/leghe/${league.id}/giocatori/${id}`}
                  variant="text"
                  aria-label={it.league.managePlayer(name)}
                >
                  {it.league.manage}
                </ButtonLink>
              </li>
            ))}
          </ul>
        </section>
      )}
      <ButtonLink href={`/leghe/${league.id}/esci`} variant="text">
        {it.league.leave}
      </ButtonLink>
    </Screen>
  );
}
