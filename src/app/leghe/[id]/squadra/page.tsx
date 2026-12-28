import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { PersonRow, PersonRows } from "@/components/person-row";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { hasStarted, isBuilding } from "@/features/leagues/phase";
import { getLeague } from "@/features/leagues/queries";
import { chooseCaptain, chooseCursed, removePick } from "@/features/teams/actions";
import { ageOn, CURSED_BELOW, isLocal, worthToday } from "@/features/teams/person";
import { getReview, getTeam } from "@/features/teams/queries";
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
  if (!league || !isBuilding(league.phase)) notFound();

  const { rules } = league;
  const inReview = league.phase === "review";
  const [team, review] = await Promise.all([getTeam(id, viewer.id), inReview ? getReview(id) : []]);
  const mine = new Map(
    review.filter(({ playerId }) => playerId === viewer.id).map((one) => [one.personId, one.status]),
  );
  // A squadre scoperte una carica si assegna solo se è rimasta libera.
  const alive = team.filter(({ dead }) => !dead);
  const captainOpen = rules.captainDoubles && !(inReview && alive.some(({ isCaptain }) => isCaptain));
  const cursedOpen = rules.cursedUnder40 && !(inReview && alive.some(({ isCursed }) => isCursed));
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
        {team.map((person) => {
          const status = mine.get(person.id);
          const age = it.team.age(ageOn(person.bornOn, today));
          const known = isLocal(person.id) ? it.team.local : person.occupation;
          return (
            <PersonRow
              key={person.id}
              name={person.name}
              detail={
                person.dead
                  ? it.team.diedBefore
                  : status === "rejected"
                    ? it.team.rejected
                    : [age, known, status && it.review.status[status]].filter(Boolean).join(", ")
              }
              look={person.dead || status === "rejected" ? "off" : undefined}
              points={person.dead || status === "rejected" ? undefined : worthToday(person, today, rules)}
              isCaptain={rules.captainDoubles && person.isCaptain && !person.dead}
              isCursed={rules.cursedUnder40 && person.isCursed && !person.dead}
            >
              <div className={styles.actions}>
                {captainOpen && !person.isCaptain && !person.dead && status !== "rejected" && (
                  <ActionButton
                    action={chooseCaptain.bind(null, id, person.id)}
                    variant="text"
                    aria-label={it.team.chooseCaptainNamed(person.name)}
                  >
                    {it.team.chooseCaptain}
                  </ActionButton>
                )}
                {cursedOpen &&
                  !person.isCursed &&
                  !person.dead &&
                  status !== "rejected" &&
                  ageOn(person.bornOn, today) < CURSED_BELOW && (
                    <ActionButton
                      action={chooseCursed.bind(null, id, person.id)}
                      variant="text"
                      aria-label={it.team.chooseCursedNamed(person.name)}
                    >
                      {it.team.chooseCursed}
                    </ActionButton>
                  )}
                {(!inReview || person.dead || status === "rejected") && (
                  <ActionButton
                    action={removePick.bind(null, id, person.id)}
                    variant="text"
                    aria-label={it.team.removeNamed(person.name)}
                  >
                    {it.team.remove}
                  </ActionButton>
                )}
              </div>
            </PersonRow>
          );
        })}
      </PersonRows>
      <div className={stack.group}>
        <p>{inReview ? it.team.revealed : teamProgress(team, rules)}</p>
        <p className="dettaglio tenue">{inReview ? it.team.today : `${it.team.today} ${it.team.hidden}`}</p>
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
