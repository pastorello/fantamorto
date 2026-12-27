import { expect, test } from "vitest";
import { isEmbeddedBrowser } from "./embedded-browser";
import { parseCode, parseEmail } from "./validation";

test("l'email si ripulisce", () => {
  expect(parseEmail("  Renzo@Example.com ")).toBe("renzo@example.com");
});

test.each(["", "renzo", "renzo@", "renzo@example", "ren zo@example.com", "a@b@c.it", null])(
  "rifiuta l'email %j",
  (value) => expect(parseEmail(value)).toBeNull(),
);

test.each(["123456", " 123 456 ", "123-456"])("accetta il codice %j", (value) => {
  expect(parseCode(value)).toBe("123456");
});

test.each(["12345", "1234567", "abcdef", "", null])("rifiuta il codice %j", (value) => {
  expect(parseCode(value)).toBeNull();
});

const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const android = "Mozilla/5.0 (Linux; Android 15; Pixel 7";

test.each([
  ["Safari su iPhone", `${iphone} Version/18.0 Mobile/15E148 Safari/604.1`, false],
  ["finestra interna su iPhone", `${iphone} Mobile/15E148`, true],
  ["Chrome su Android", `${android}) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36`, false],
  ["finestra interna su Android", `${android}; wv) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36`, true],
  ["Chrome sul computer", "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/140.0 Safari/537.36", false],
])("%s", (_, userAgent, expected) => {
  expect(isEmbeddedBrowser(userAgent)).toBe(expected);
});
