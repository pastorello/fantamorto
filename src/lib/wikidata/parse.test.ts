import { describe, expect, it } from "vitest";
import { readPerson, searchTerms, type Entity } from "./parse";

// Forma delle risposte registrate da Wikidata il 28 dicembre 2026, con nomi dei Promessi sposi.
type Rank = "preferred" | "normal" | "deprecated";
const time = (value: string, precision = 11, rank: Rank = "normal") => ({
  rank,
  mainsnak: {
    snaktype: "value" as const,
    datavalue: { type: "time", value: { time: `+${value}T00:00:00Z`, timezone: 0, before: 0, after: 0, precision } },
  },
});
const item = (id: string) => ({
  rank: "normal" as const,
  mainsnak: { snaktype: "value" as const, datavalue: { value: { "entity-type": "item", id } } },
});
const abbondio = (claims: Entity["claims"] = {}): Entity => ({
  id: "Q800000001",
  labels: { it: { value: "Don Abbondio" }, en: { value: "Father Abbondio" } },
  descriptions: { it: { value: "curato italiano (1942-)" } },
  claims: { P31: [item("Q5")], P569: [time("1942-03-07")], ...claims },
});

describe("lettura di una persona", () => {
  it("prende nome, descrizione senza anni e giorno di nascita", () => {
    expect(readPerson(abbondio())).toEqual({
      id: "Q800000001",
      name: "Don Abbondio",
      occupation: "curato italiano",
      bornOn: "1942-03-07",
      dead: false,
      diedOn: null,
    });
  });

  it("usa il nome comune a tutte le lingue, poi quello inglese", () => {
    expect(readPerson({ ...abbondio(), labels: { mul: { value: "Abbondio" }, en: { value: "A." } } })?.name).toBe("Abbondio");
    expect(readPerson({ ...abbondio(), labels: { en: { value: "Father Abbondio" } } })?.name).toBe("Father Abbondio");
    expect(readPerson({ ...abbondio(), labels: {} })).toBeNull();
  });

  it("scarta ciò che non è una persona", () => {
    expect(readPerson(abbondio({ P31: [item("Q3331189")] }))).toBeNull();
  });

  it.each([
    ["solo l’anno", [time("1942-00-00", 9)], null],
    ["due giorni diversi", [time("1942-03-07"), time("1943-03-07")], null],
    ["due volte lo stesso giorno", [time("1942-03-07"), time("1942-03-07")], "1942-03-07"],
    ["un giorno e il solo anno", [time("1942-03-07"), time("1942-00-00", 9)], "1942-03-07"],
    ["una data preferita", [time("1943-03-07"), time("1942-03-07", 11, "preferred")], "1942-03-07"],
    ["una data smentita", [time("1942-03-07"), time("1943-03-07", 11, "deprecated")], "1942-03-07"],
    ["nessuna data", undefined, null],
  ])("nascita: %s", (_, P569, expected) => {
    expect(readPerson(abbondio({ P569 }))?.bornOn).toBe(expected);
  });

  it.each([
    ["giorno completo", [time("2026-10-03")], true, "2026-10-03"],
    ["solo il mese", [time("2026-10-00", 10)], true, null],
    ["due giorni diversi", [time("2026-10-03"), time("2026-10-04")], true, null],
    ["data smentita", [time("2026-10-03", 11, "deprecated")], false, null],
    ["morto, data ignota", [{ rank: "normal" as const, mainsnak: { snaktype: "somevalue" as const } }], true, null],
    ["in vita per certo", [{ rank: "normal" as const, mainsnak: { snaktype: "novalue" as const } }], false, null],
  ])("decesso: %s", (_, P570, dead, diedOn) => {
    expect(readPerson(abbondio({ P570 }))).toMatchObject({ dead, diedOn });
  });
});

describe("parole da cercare", () => {
  it("toglie gli operatori di ricerca e tiene gli accenti", () => {
    expect(searchTerms('  "Don" -Abbondio* | P31:Q5 ')).toBe("Don Abbondio P31 Q5");
    expect(searchTerms("Niccolò dell’Adda")).toBe("Niccolò dell Adda");
  });

  it("chiede almeno tre lettere", () => {
    expect(searchTerms("ab")).toBeNull();
    expect(searchTerms("a b")).toBeNull();
    expect(searchTerms("abb")).toBe("abb");
  });
});
