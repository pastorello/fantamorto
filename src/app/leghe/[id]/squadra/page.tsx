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
import { chooseCaptain, chooseCursed, removePick } from "@/features/teams/actions";
import { ageOn, CURSED_BELOW, isLocal, worthToday } from "@/features/teams/person";
import { getLocals, getTeam, type Local } from "@/features/teams/queries";
import { countNames, teamProgress } from "@/features/teams/progress";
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
  const [team, locals] = await Promise.all([getTeam(id, viewer.id), getLocals(id)]);
  const answers = locals.find((local) => local.answers)?.answers;
  const today = todayInRome();
  const chosen = countNames(team);
  const add = (
    <ButtonLink href={`/leghe/${id}/squadra/cerca`} wide>
      {it.team.add}
    </ButtonLink>
  );

  const propose = rules.localPerson && !team.some((person) => isLocal(person.id)) && (
    <ButtonLink href={`/leghe/${id}/squadra/local`} variant="secondary" wide>
      {it.team.proposeLocal}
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
        {propose}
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
                : [it.team.age(ageOn(person.bornOn, today)), isLocal(person.id) && answers ? describeAnswers(answers) : person.occupation]
                    .filter(Boolean)
                    .join(", ")
            }
            look={person.dead ? "off" : undefined}
            points={person.dead ? undefined : worthToday(person, today, rules)}
            isCaptain={rules.captainDoubles && person.isCaptain && !person.dead}
            isCursed={rules.cursedUnder40 && person.isCursed && !person.dead}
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
              {rules.cursedUnder40 &&
                !person.isCursed &&
                !person.dead &&
                ageOn(person.bornOn, today) < CURSED_BELOW && (
                  <ActionButton
                    action={chooseCursed.bind(null, id, person.id)}
                    variant="text"
                    aria-label={it.team.chooseCursedNamed(person.name)}
                  >
                    {it.team.chooseCursed}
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
        <p>{teamProgress(team, locals, rules)}</p>
        <p className="dettaglio tenue">
          {it.team.today} {it.team.hidden}
        </p>
      </div>
      {(chosen < rules.namesPerTeam || propose) && (
        <div className={`${stack.group} ${stack.push}`}>
          {chosen < rules.namesPerTeam && add}
          {propose}
        </div>
      )}
    </Screen>
  );
}

function describeAnswers({ approvals, voters, refused }: NonNullable<Local["answers"]>): string {
  if (refused) return it.team.localRefused;
  return approvals < voters ? it.team.localAnswers(approvals, voters) : it.team.localApproved;
}
