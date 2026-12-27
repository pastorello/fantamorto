import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { tokensToCss } from "../../scripts/tokens.mjs";

test("tokens.css corrisponde a design/tokens.json", () => {
  const tokens = JSON.parse(readFileSync("design/tokens.json", "utf8"));
  expect(readFileSync("src/styles/tokens.css", "utf8")).toBe(tokensToCss(tokens));
});
