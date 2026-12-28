import { expect, test } from "vitest";
import { formatInviteCode, parseInviteCode } from "./invite-code";
import { parseLeague, parseRuleChange, proposedRules } from "./rules";

const TODAY = "2026-12-28";
const VALID: [string, string][] = [
  ["name", " I Bravi  di Lecco "],
  ["namesPerTeam", "10"],
  ["scoring", "age"],
  ["captain", "double"],
  ["repeated", "allowed"],
  ["cursed", "on"],
  ["local", "on"],
  ["approval", "vote"],
  ["startsOn", "2027-01-04"],
  ["endsOn", "2028-01-04"],
  ["notes", ""],
];

function form(changes: Record<string, string> = {}, extra: [string, string][] = []) {
  const data = new FormData();
  for (const [key, value] of VALID) data.set(key, changes[key] ?? value);
  for (const [key, value] of extra) data.append(key, value);
  return data;
}

test("i valori proposti sono quelli del regolamento", () => {
  const proposed = proposedRules(TODAY);
  const data = form(
    { notes: proposed.notes!.replaceAll("\n", "\r\n") }, // Come lo manda il browser.
    proposed.bonuses.flatMap(({ name, points, description }): [string, string][] => [
      ["bonusName", name], ["bonusPoints", String(points)], ["bonusDescription", description!],
    ]),
  );
  expect(proposed.bonuses).toHaveLength(13);
  expect(parseLeague(data, TODAY)).toEqual({ league: { name: "I Bravi di Lecco", ...proposed } });
});

test("legge le scelte diverse e i bonus, saltando le righe vuote", () => {
  const data = form({ scoring: "fixed", captain: "none", repeated: "forbidden", cursed: "", local: "", approval: "admin" }, [
    ["fixedPoints", "50"],
    ["bonusName", "Compleanno"], ["bonusPoints", "5"],
    ["bonusName", ""], ["bonusPoints", ""],
  ]);
  expect(parseLeague(data, TODAY)).toMatchObject({
    league: {
      fixedPoints: 50, captainDoubles: false, repeatedNames: false, cursedUnder40: false, localPerson: false, teamsVoted: false,
      bonuses: [{ name: "Compleanno", points: 5, description: null }],
      notes: null,
    },
  });
});

test.each([
  ["name", { name: "L" }, []],
  ["namesPerTeam", { namesPerTeam: "2" }, []],
  ["namesPerTeam", { namesPerTeam: "21" }, []],
  ["namesPerTeam", { namesPerTeam: "3.5" }, []],
  ["startsOn", { startsOn: "2026-12-27" }, []],
  ["startsOn", { startsOn: "" }, []],
  ["endsOn", { endsOn: "2027-01-04" }, []],
  ["endsOn", { endsOn: "" }, []],
  ["fixedPoints", { scoring: "fixed" }, [["fixedPoints", "0"]]],
  ["notes", { notes: "a".repeat(2001) }, []],
  ["bonuses", {}, [["bonusName", "Compleanno"], ["bonusPoints", ""]]],
  ["bonuses", {}, Array.from({ length: 21 }, () => [["bonusName", "Uno"], ["bonusPoints", "1"]]).flat()],
] as [string, Record<string, string>, [string, string][]][])(
  "segnala il campo sbagliato: %s %o",
  (field, changes, extra) => {
    const result = parseLeague(form(changes, extra), TODAY);
    expect("errors" in result && Object.keys(result.errors)).toEqual([field]);
  },
);

test("il codice si può scrivere come capita", () => {
  for (const typed of ["K7QM-4TXP", "k7qm4txp", " K7QM 4TXP "]) {
    expect(parseInviteCode(typed)).toBe("K7QM4TXP");
  }
  expect(formatInviteCode("K7QM4TXP")).toBe("K7QM-4TXP");
});

test.each(["", "K7QM-4TX", "K7QM-4TXPP", "K7QM-4TX0", "K7QM-4TXI", null])("rifiuta il codice %j", (typed) => {
  expect(parseInviteCode(typed)).toBeNull();
});

test("a lega avviata i bonus tengono il loro identificativo e il resto non si legge", () => {
  const data = form({ namesPerTeam: "3", repeated: "forbidden" }, [
    ["bonusId", "b1"], ["bonusName", "Compleanno"], ["bonusPoints", "5"],
    ["bonusId", ""], ["bonusName", "In diretta"], ["bonusPoints", "9"],
  ]);
  expect(parseRuleChange(data)).toEqual({
    change: {
      fixedPoints: null, captainDoubles: true, cursedUnder40: true, notes: null, endsOn: "2028-01-04",
      bonuses: [
        { id: "b1", name: "Compleanno", points: 5, description: null },
        { id: null, name: "In diretta", points: 9, description: null },
      ],
    },
  });
});
