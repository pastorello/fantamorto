// Forma delle risposte: https://doc.wikimedia.org/Wikibase/master/php/docs_topics_json.html

type Term = { value: string };
type Statement = {
  rank: "preferred" | "normal" | "deprecated";
  mainsnak: { snaktype: "value" | "somevalue" | "novalue"; datavalue?: { value: unknown } };
};
export type Entity = {
  id: string;
  missing?: unknown;
  labels?: Record<string, Term | undefined>;
  descriptions?: Record<string, Term | undefined>;
  claims?: Record<string, Statement[] | undefined>;
};

export type Person = {
  id: string;
  name: string;
  occupation: string | null;
  /** Null se Wikidata non dice il giorno, o ne dice più d'uno. */
  bornOn: string | null;
  dead: boolean;
  /** Null anche per chi è morto, se il giorno non è certo. */
  diedOn: string | null;
};

const HUMAN = "Q5";
const DAY = 11;

/** Le dichiarazioni che valgono: le preferite se ci sono, altrimenti le normali. */
function best(entity: Entity, property: string): Statement[] {
  const valid = (entity.claims?.[property] ?? []).filter(({ rank }) => rank !== "deprecated");
  const preferred = valid.filter(({ rank }) => rank === "preferred");
  return preferred.length > 0 ? preferred : valid;
}

function itemIds(entity: Entity, property: string): string[] {
  return best(entity, property)
    .map(({ mainsnak }) => (mainsnak.datavalue?.value as { id?: string } | undefined)?.id)
    .filter((id) => id !== undefined);
}

/** Il giorno, solo se è completo e non ce ne sono due diversi. */
function certainDay(statements: Statement[]): string | null {
  const days = new Set<string>();
  for (const { mainsnak } of statements) {
    const value = mainsnak.datavalue?.value as { time: string; precision: number } | undefined;
    const day = value && value.precision >= DAY && /^\+(\d{4}-\d{2}-\d{2})T/.exec(value.time)?.[1];
    if (day) days.add(day);
  }
  return days.size === 1 ? [...days][0] : null;
}

export function readOccupationIds(entity: Entity): string[] {
  return itemIds(entity, "P106").slice(0, 2);
}

/** Su Wikidata `mul` è il nome che vale per tutte le lingue. */
export function readLabel(entity: Entity): string | null {
  const { it, mul, en } = entity.labels ?? {};
  return (it ?? mul ?? en)?.value ?? null;
}

/** La descrizione senza gli anni di vita tra parentesi: l'età la calcola l'app. */
function readDescription(entity: Entity): string | null {
  const text = entity.descriptions?.it?.value.replace(/\s*\([^)]*\d{4}[^)]*\)/g, "").trim();
  return text ? text.slice(0, 200) : null;
}

/** Null se non è una persona o non ha un nome. */
export function readPerson(entity: Entity): Person | null {
  const name = readLabel(entity);
  if (!name || !itemIds(entity, "P31").includes(HUMAN)) return null;
  // Conta anche una data incompleta o «valore sconosciuto». «Nessun valore» vuol dire che è in vita.
  const deaths = best(entity, "P570").filter(({ mainsnak }) => mainsnak.snaktype !== "novalue");
  return {
    id: entity.id,
    name: name.slice(0, 200),
    occupation: readDescription(entity),
    bornOn: certainDay(best(entity, "P569")),
    dead: deaths.length > 0,
    diedOn: certainDay(deaths),
  };
}

/** Ciò che si scrive nella casella diventa parole semplici: niente operatori di ricerca. */
export function searchTerms(text: string): string | null {
  const words = text
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .slice(0, 80);
  return words.replaceAll(" ", "").length >= 3 ? words : null;
}
