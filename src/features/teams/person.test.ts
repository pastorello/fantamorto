import { describe, expect, it } from "vitest";
import { ageOn, refusal, worthToday } from "./person";

const person = { id: "Q1", name: "Perpetua", occupation: null, bornOn: "1948-10-02", dead: false, diedOn: null };
const rules = { fixedPoints: null, captainDoubles: true };

describe("età", () => {
  it("cambia il giorno del compleanno", () => {
    expect(ageOn("1948-10-02", "2026-10-01")).toBe(77);
    expect(ageOn("1948-10-02", "2026-10-02")).toBe(78);
  });

  it("chi è nato il 29 febbraio compie gli anni il 1° marzo", () => {
    expect(ageOn("1948-02-29", "2027-02-28")).toBe(78);
    expect(ageOn("1948-02-29", "2027-03-01")).toBe(79);
  });
});

describe("chi si può scegliere", () => {
  it("persone vive, maggiorenni e con il giorno di nascita", () => {
    expect(refusal(person, "2026-12-28")).toBeNull();
    expect(refusal({ ...person, dead: true }, "2026-12-28")).toBe("dead");
    expect(refusal({ ...person, bornOn: null }, "2026-12-28")).toBe("noBirthday");
    expect(refusal({ ...person, bornOn: "2008-12-29" }, "2026-12-28")).toBe("minor");
    expect(refusal({ ...person, bornOn: "2008-12-28" }, "2026-12-28")).toBeNull();
  });
});

describe("punti che varrebbe oggi", () => {
  it("100 meno l’età, mai meno di 1", () => {
    expect(worthToday("1948-10-02", "2026-12-28", rules)).toBe(22);
    expect(worthToday("1920-10-02", "2026-12-28", rules)).toBe(1);
  });

  it("punti fissi, e capitano che vale doppio", () => {
    expect(worthToday("1948-10-02", "2026-12-28", { fixedPoints: 50, captainDoubles: true })).toBe(50);
    expect(worthToday("1948-10-02", "2026-12-28", rules, true)).toBe(44);
    expect(worthToday("1948-10-02", "2026-12-28", { ...rules, captainDoubles: false }, true)).toBe(22);
  });
});
