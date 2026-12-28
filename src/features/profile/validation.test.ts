import { expect, test } from "vitest";
import { parseDisplayName } from "./validation";

test("il nome si ripulisce dagli spazi", () => {
  expect(parseDisplayName("  Fra   Cristoforo ")).toBe("Fra Cristoforo");
});

test.each(["Lucia", "Pèrpetua 2", "aa", "a".repeat(30)])("accetta %j", (name) => {
  expect(parseDisplayName(name)).toBe(name);
});

test.each(["", " ", "R", "a".repeat(31), "Ren\u200Bzo", "\u202Eoznet", null])("rifiuta %j", (name) => {
  expect(parseDisplayName(name)).toBeNull();
});
