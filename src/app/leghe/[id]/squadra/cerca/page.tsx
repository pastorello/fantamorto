import type { Metadata } from "next";
import Form from "next/form";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { Icon } from "@/components/icon";
import { PersonRow, PersonRows } from "@/components/person-row";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { requirePlayer } from "@/features/auth/viewer";
import { hasStarted, isBuilding } from "@/features/leagues/phase";
import { getLeague, type League } from "@/features/leagues/queries";
import { addPick } from "@/features/teams/actions";
import { ageOn, refusal, worthToday } from "@/features/teams/person";
import { countNames } from "@/features/teams/progress";
import { getTaken, getTeam } from "@/features/teams/queries";
import { todayInRome } from "@/lib/dates";
import { searchPeople, searchTerms, WikidataBusy, type Person } from "@/lib/wikidata";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.search.title };

export default async function SearchPage({ params, searchParams }: PageProps<"/leghe/[id]/squadra/cerca">) {
  const { id } = await params;
  const { q } = await searchParams;
  const text = typeof q === "string" ? q.trim() : "";
  const viewer = await requirePlayer(`/leghe/${id}/squadra/cerca`);
  const league = await getLeague(id);
  // Chi ha tenuto la pagina aperta mentre la lega partiva ritrova la sua squadra, ormai bloccata.
  if (league && hasStarted(league.phase)) redirect(`/leghe/${id}/squadre/${viewer.id}`);
  if (!league || !isBuilding(league.phase)) notFound();

  const team = await getTeam(id, viewer.id);
  const left = league.rules.namesPerTeam - countNames(team);
  const tooShort = text !== "" && !searchTerms(text);

  return (
    <Screen
      title={it.search.title}
      back={`/leghe/${id}/squadra`}
      note={it.team.count(league.rules.namesPerTeam - left, league.rules.namesPerTeam)}
      wikidata
    >
      <Form action="" className={stack.form}>
        <Field
          key={text}
          label={it.search.label}
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          maxLength={80}
          placeholder={it.search.example}
          defaultValue={text}
          error={tooShort ? it.search.hint : undefined}
          required
        />
        <SubmitButton wide variant={text ? "secondary" : "primary"}>
          {it.search.submit}
        </SubmitButton>
      </Form>
      <p className="tenue" role="status">
        {left > 0 ? it.search.left(left) : it.search.full}
      </p>
      {text && !tooShort && (
        <Suspense key={text} fallback={<p role="status">{it.search.searching}</p>}>
          <Results league={league} text={text} mine={new Set(team.map((one) => one.id))} canAdd={left > 0} />
        </Suspense>
      )}
      {team.length > 0 && (
        <div className={stack.push}>
          <ButtonLink href={`/leghe/${id}/squadra`} variant={left > 0 ? "text" : "primary"} wide>
            {it.search.done}
          </ButtonLink>
        </div>
      )}
    </Screen>
  );
}

type ResultsProps = { league: League; text: string; mine: Set<string>; canAdd: boolean };

async function Results({ league, text, mine, canAdd }: ResultsProps) {
  let people: Person[];
  try {
    people = await searchPeople(text);
  } catch (error) {
    if (error instanceof WikidataBusy) return <FormMessage error={it.errors.wikidataBusy} />;
    throw error;
  }
  if (people.length === 0) {
    return (
      <section className={stack.group}>
        <h2 className="titoletto">{it.search.noneTitle}</h2>
        <p>{it.search.noneText}</p>
      </section>
    );
  }

  const today = todayInRome();
  const taken = await getTaken(league.id, people.map(({ id }) => id));
  const rows = people.map((person) => {
    const refused = refusal(person, today);
    const why = mine.has(person.id)
      ? it.search.added
      : refused
        ? it.search.refusals[refused]
        : taken.has(person.id)
          ? it.search.taken
          : null;
    return { person, why };
  });
  // Prima chi si può scegliere, senza toccare l'ordine di Wikidata dentro i due gruppi.
  rows.sort((a, b) => Number(a.why !== null) - Number(b.why !== null));

  return (
    <PersonRows>
      {rows.map(({ person, why }) => {
        if (why || !person.bornOn) {
          const known = person.occupation ? `${person.occupation}. ` : "";
          return <PersonRow key={person.id} name={person.name} detail={known + why} look="off" />;
        }
        const age = it.team.age(ageOn(person.bornOn, today));
        return (
          <PersonRow
            key={person.id}
            name={person.name}
            detail={person.occupation ? `${age}, ${person.occupation}` : age}
            points={worthToday({ bornOn: person.bornOn }, today, league.rules)}
          >
            {canAdd && (
              <ActionButton
                action={addPick.bind(null, league.id, person.id)}
                variant="icon"
                aria-label={it.search.add(person.name)}
              >
                <Icon name="aggiungi" />
              </ActionButton>
            )}
          </PersonRow>
        );
      })}
    </PersonRows>
  );
}
