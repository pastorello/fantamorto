import { expect, test } from "vitest";
import { safePath, withNext } from "./safe-path";

test.each(["/", "/invito/abc", "/nome?a=1#fine"])("accetta %s", (path) => {
  expect(safePath(path)).toBe(path);
});

test.each([
  "https://altrove.example",
  "//altrove.example",
  "/\\altrove.example",
  "/\t/altrove.example",
  "/.//altrove.example",
  "javascript:alert(1)",
  "invito",
  "",
  undefined,
  ["/a", "/b"],
])("rifiuta %j", (path) => {
  expect(safePath(path)).toBe("/");
});

test("withNext conserva la pagina di partenza", () => {
  expect(withNext("/accedi", "/")).toBe("/accedi");
  expect(withNext("/accedi", "/invito/a?b=1")).toBe("/accedi?next=%2Finvito%2Fa%3Fb%3D1");
});
