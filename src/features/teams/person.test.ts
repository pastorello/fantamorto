import { describe, expect, it } from "vitest";
import { ageOn, refusal, worthToday } from "./person";

const person = { id: "Q1", name: "Perpetua", occupation: null, bornOn: "1948-10-02", dead: false, diedOn: null };
const rules = { fixedPoints: null, captainDoubles: true, cursedUnder40: true };
const TODAY = "2026-12-28";
const perpetua = { bornOn: "1948-10-02" };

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
    expect(worthToday(perpetua, TODAY, rules)).toBe(22);
    expect(worthToday({ bornOn: "1920-10-02" }, TODAY, rules)).toBe(1);
  });

  it("punti fissi, e capitano che vale doppio", () => {
    const captain = { ...perpetua, isCaptain: true };
    expect(worthToday(perpetua, TODAY, { ...rules, fixedPoints: 50 })).toBe(50);
    expect(worthToday(captain, TODAY, rules)).toBe(44);
    expect(worthToday(captain, TODAY, { ...rules, captainDoubles: false })).toBe(22);
  });

  it("morte maledetta: prima il 50% in più, poi il doppio, poi si arrotonda in su", () => {
    const griso = { bornOn: "1991-10-02", isCursed: true };
    expect(worthToday(griso, TODAY, rules)).toBe(98);
    expect(worthToday({ ...griso, isCaptain: true }, TODAY, rules)).toBe(195);
    expect(worthToday(griso, TODAY, { ...rules, cursedUnder40: false })).toBe(65);
  });
});
