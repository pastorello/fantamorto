import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { PersonRow, PersonRows } from "@/components/person-row";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { chooseCaptain, removePick } from "@/features/teams/actions";
import { ageOn, worthToday } from "@/features/teams/person";
import { getTeam } from "@/features/teams/queries";
import { teamProgress } from "@/features/teams/progress";
import { todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";
import styles from "./team.module.css";

export const metadata: Metadata = { title: it.team.title };

export default async function TeamPage({ params }: PageProps<"/leghe/[id]/squadra">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/squadra`);
  const league = await getLeague(id);
  // Chi ha tenuto la pagina aperta mentre la lega partiva ritrova la sua squadra, ormai bloccata.
  if (league && hasStarted(league.phase)) redirect(`/leghe/${id}/squadre/${viewer.id}`);
  if (league?.phase !== "enrollment") notFound();

  const { rules } = league;
  const team = await getTeam(id, viewer.id);
  const today = todayInRome();
  const chosen = team.filter(({ dead }) => !dead).length;
  const add = (
    <ButtonLink href={`/leghe/${id}/squadra/cerca`} wide>
      {it.team.add}
    </ButtonLink>
  );

  if (team.length === 0) {
    return (
      <Screen title={it.team.title} back={`/leghe/${id}`} note={it.team.count(0, rules.namesPerTeam)}>
        <section className={stack.empty}>
          <h2 className="titoletto">{it.team.emptyTitle}</h2>
          <p className="tenue">{it.team.emptyText}</p>
        </section>
        {add}
      </Screen>
    );
  }

  return (
    <Screen
      title={it.team.title}
      back={`/leghe/${id}`}
      note={it.team.count(chosen, rules.namesPerTeam)}
      wikidata
    >
      <PersonRows>
        {team.map((person) => (
          <PersonRow
            key={person.id}
            name={person.name}
            detail={
              person.dead
                ? it.team.diedBefore
                : [it.team.age(ageOn(person.bornOn, today)), person.occupation].filter(Boolean).join(", ")
            }
            look={person.dead ? "off" : undefined}
            points={person.dead ? undefined : worthToday(person.bornOn, today, rules, person.isCaptain)}
            isCaptain={rules.captainDoubles && person.isCaptain && !person.dead}
          >
            <div className={styles.actions}>
              {rules.captainDoubles && !person.isCaptain && !person.dead && (
                <ActionButton
                  action={chooseCaptain.bind(null, id, person.id)}
                  variant="text"
                  aria-label={it.team.chooseCaptainNamed(person.name)}
                >
                  {it.team.chooseCaptain}
                </ActionButton>
              )}
              <ActionButton
                action={removePick.bind(null, id, person.id)}
                variant="text"
                aria-label={it.team.removeNamed(person.name)}
              >
                {it.team.remove}
              </ActionButton>
            </div>
          </PersonRow>
        ))}
      </PersonRows>
      <div className={stack.group}>
        <p>{teamProgress(chosen, team.some((one) => one.isCaptain && !one.dead), rules)}</p>
        <p className="dettaglio tenue">
          {it.team.today} {it.team.hidden}
        </p>
      </div>
      {chosen < rules.namesPerTeam && <div className={stack.push}>{add}</div>}
    </Screen>
  );
}
