import { expect, test } from "vitest";
import { addDays, formatDate, oneYearAfter, parseDate, todayInRome } from "./dates";

test("oggi si legge sul calendario di Roma", () => {
  expect(todayInRome(new Date("2027-01-31T23:30:00Z"))).toBe("2027-02-01");
  expect(todayInRome(new Date("2027-07-01T21:59:00Z"))).toBe("2027-07-01");
});

test("i giorni si sommano anche a cavallo dell'anno", () => {
  expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
});

test("un anno dopo, anche dal 29 febbraio", () => {
  expect(oneYearAfter("2026-12-28")).toBe("2027-12-28");
  expect(oneYearAfter("2028-02-29")).toBe("2029-02-28");
});

test("accetta solo giorni che esistono", () => {
  expect(parseDate("2027-12-31")).toBe("2027-12-31");
  for (const value of ["2027-04-31", "2027-02-29", "31/12/2027", "2027-13-01", "", null]) {
    expect(parseDate(value)).toBeNull();
  }
});

test("scrive la data per esteso", () => {
  expect(formatDate("2027-12-08")).toBe("8 dicembre 2027");
});
