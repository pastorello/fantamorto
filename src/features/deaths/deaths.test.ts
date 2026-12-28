import { describe, expect, it } from "vitest";
import { daysLeft } from "./deadline";
import { parseSource } from "./source";

describe("fonte di una segnalazione", () => {
  it("accetta l'indirizzo di una pagina", () => {
    expect(parseSource("  https://example.com/necrologi?id=1 ")).toBe("https://example.com/necrologi?id=1");
    expect(parseSource("HTTP://example.com")).toBe("http://example.com/");
  });

  it.each(["", "example.com", "javascript:alert(1)", "data:text/html,ciao", "https://", "https://localhost", null])(
    "rifiuta %s",
    (typed) => expect(parseSource(typed)).toBeNull(),
  );

  it("rifiuta un indirizzo troppo lungo", () => {
    expect(parseSource(`https://example.com/${"a".repeat(500)}`)).toBeNull();
  });
});

describe("giorni che restano per rispondere", () => {
  const now = new Date("2026-12-28T10:00:00Z");
  it("sono 7 all'inizio e finiscono a 0", () => {
    expect(daysLeft("2026-12-28T10:00:00Z", now)).toBe(7);
    expect(daysLeft("2026-12-27T09:00:00Z", now)).toBe(6);
    expect(daysLeft("2026-12-22T09:00:00Z", now)).toBe(1);
    expect(daysLeft("2026-12-21T10:00:00Z", now)).toBe(0);
    expect(daysLeft("2026-12-01T10:00:00Z", now)).toBe(0);
  });
});
