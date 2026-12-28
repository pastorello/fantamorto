import { expect, test } from "vitest";
import { describe } from "@/features/history/describe";
import { writeEmail, type Notice } from "./message";

const notice: Notice = {
  kind: "proposed",
  automatic: null,
  author: null,
  person: "Don Abbondio",
  reason: null,
  details: null,
  leagueId: "abc",
  league: "Amici <di> Olate",
  diedOn: "2027-03-02",
};
const rules = { fixedPoints: null, captainDoubles: true, endsOn: "2027-12-28", bonuses: [] };

test("una proposta porta chi amministra a decidere", () => {
  const { subject, text } = writeEmail(notice, "https://esempio.it");
  expect(subject).toBe("Decesso da confermare: Don Abbondio");
  expect(text).toContain("Data: 2 marzo 2027.");
  expect(text).toContain("Rispondi: https://esempio.it/leghe/abc");
  expect(text).toContain("Spegni gli avvisi dal tuo profilo: https://esempio.it/profilo");
  expect(writeEmail({ ...notice, diedOn: null }, "").text).toContain("Wikidata non dice il giorno");
});

test("i nomi scritti dalle persone non diventano HTML", () => {
  const { html } = writeEmail(notice, "https://esempio.it");
  expect(html).toContain("Amici &lt;di&gt; Olate");
  expect(html).not.toContain("<di>");
});

test("un cambio di regole elenca solo ciò che cambia, con il motivo", () => {
  const after = { ...rules, cursedUnder40: true, notes: "Niente parenti.", endsOn: "2028-01-31", bonuses: [{ name: "In diretta", points: 5 }] };
  expect(
    describe({
      ...notice, kind: "rules", automatic: false, author: "Agnese", person: null,
      reason: "Era sbagliata", details: { before: rules, after },
    }),
  ).toEqual({
    text: "Agnese ha cambiato le regole.",
    lines: [
      "Morte maledetta: prima nessuno, adesso 50% in più, sotto i 40 anni.",
      "Fine: prima 28 dicembre 2027, adesso 31 gennaio 2028.",
      "Bonus: prima nessuno, adesso In diretta +5.",
      "Sono cambiati i patti del gruppo. Si leggono nelle regole.",
      "Motivo: Era sbagliata",
    ],
  });
});

test("la storia distingue l'app da chi non c'è più", () => {
  const entry = { ...notice, kind: "confirmed", details: {} };
  expect(describe({ ...entry, automatic: true }).text).toContain("si è confermato da solo");
  expect(describe({ ...entry, automatic: false }).text).toContain("Chi amministrava ha confermato");
});
