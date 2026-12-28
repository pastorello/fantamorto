import "server-only";
import { unstable_cache } from "next/cache";
import { readLabel, readOccupationIds, readPerson, searchTerms, type Entity, type Person } from "./parse";

export type { Person } from "./parse";
export { searchTerms } from "./parse";

/** Wikidata non risponde o chiede di rallentare. `retryAfter` è in secondi. */
export class WikidataBusy extends Error {
  constructor(readonly retryAfter: number) {
    super("Wikidata non è disponibile");
  }
}

export const MAX_ENTITIES = 50;
const RESULTS = 12;
const LANGUAGES = "it|mul|en";
const HOUR = 60 * 60;
/** Più di così chi cerca non aspetta: si dice di riprovare. */
const LONGEST_WAIT = 4;

// Il contatto è l'indirizzo dell'app: Wikidata lo chiede a chi la interroga con un programma.
const userAgent = () => `Fantamorto/1.0${process.env.APP_URL ? ` (${process.env.APP_URL})` : ""}`;

async function call<T>(params: Record<string, string>, attempt = 1): Promise<T> {
  const url = new URL(process.env.WIKIDATA_API || "https://www.wikidata.org/w/api.php");
  url.search = new URLSearchParams({ ...params, format: "json", formatversion: "2" }).toString();
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": userAgent() },
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });
  } catch {
    throw new WikidataBusy(LONGEST_WAIT);
  }
  if (!response.ok) {
    const wait = Number(response.headers.get("retry-after")) || LONGEST_WAIT;
    if (attempt < 3 && wait <= LONGEST_WAIT) {
      await new Promise((done) => setTimeout(done, wait * 1000));
      return call(params, attempt + 1);
    }
    throw new WikidataBusy(wait);
  }
  const body = await response.json();
  // Un errore dentro una risposta 200: per esempio il motore di ricerca sovraccarico.
  if (body.error) {
    console.error("Wikidata ha risposto con un errore", body.error.code);
    throw new WikidataBusy(LONGEST_WAIT);
  }
  return body;
}

async function getEntities(ids: string[], props: string): Promise<Entity[]> {
  const { entities } = await call<{ entities: Record<string, Entity> }>({
    action: "wbgetentities",
    ids: ids.join("|"),
    props,
    languages: LANGUAGES,
  });
  return Object.values(entities).filter((entity) => entity.missing === undefined);
}

/** Chi non ha una descrizione in italiano prende il nome della sua professione. */
async function withOccupations(entities: Entity[], people: Person[]) {
  const wanted = new Map<string, string[]>();
  for (const person of people) {
    const entity = entities.find(({ id }) => id === person.id);
    if (!person.occupation && entity) wanted.set(person.id, readOccupationIds(entity));
  }
  const ids = [...new Set([...wanted.values()].flat())].slice(0, MAX_ENTITIES);
  if (ids.length === 0) return people;
  let labels: Map<string, string | null>;
  try {
    const occupations = await getEntities(ids, "labels");
    labels = new Map(occupations.map((entity) => [entity.id, readLabel(entity)]));
  } catch (error) {
    // La professione è un aiuto: se manca, il personaggio si sceglie lo stesso.
    if (error instanceof WikidataBusy) return people;
    throw error;
  }
  return people.map((person) => ({
    ...person,
    occupation:
      person.occupation ??
      (wanted.get(person.id)?.map((id) => labels.get(id)).filter(Boolean).join(", ") || null),
  }));
}

async function search(terms: string): Promise<Person[]> {
  const { query } = await call<{ query: { search: { title: string }[] } }>({
    action: "query",
    list: "search",
    // L'asterisco trova anche chi ha scritto solo l'inizio del cognome. Vale per tutte le lingue.
    srsearch: `${terms}* haswbstatement:P31=Q5`,
    srlimit: String(RESULTS),
    srprop: "",
  });
  const ids = query.search.map(({ title }) => title);
  if (ids.length === 0) return [];
  const entities = await getEntities(ids, "labels|descriptions|claims");
  const people = entities.map(readPerson).filter((person) => person !== null);
  people.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  return withOccupations(entities, people);
}

// Si tiene da parte il risultato e non le risposte, che pesano più di quanto Next.js conserva.
const cachedSearch = unstable_cache(search, ["wikidata-ricerca"], { revalidate: HOUR });

/** Persone che corrispondono al testo, vive e morte, nell'ordine di Wikidata. */
export async function searchPeople(text: string): Promise<Person[]> {
  const terms = searchTerms(text);
  return terms ? cachedSearch(terms.toLowerCase()) : [];
}

/** Rilegge adesso le persone in gioco, al massimo `MAX_ENTITIES`. Null se la voce non risponde più. */
export async function getPeople(ids: string[]): Promise<Map<string, Person | null>> {
  const { entities } = await call<{ entities: Record<string, Entity> }>({
    action: "wbgetentities",
    ids: ids.join("|"),
    props: "labels|descriptions|claims",
    languages: LANGUAGES,
  });
  // Una voce unita a un'altra arriva sotto l'identificativo richiesto, che resta il nostro.
  return new Map(
    ids.map((id) => [id, entities[id]?.missing === undefined && entities[id] ? readPerson(entities[id]) : null]),
  );
}

/** Rilegge adesso una persona. Null se su Wikidata non c'è o non è una persona. */
export async function getPerson(id: string): Promise<Person | null> {
  const entities = await getEntities([id], "labels|descriptions|claims");
  const people = entities.map(readPerson).filter((person) => person !== null);
  return (await withOccupations(entities, people))[0] ?? null;
}
