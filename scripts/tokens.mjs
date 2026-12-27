// Ricava src/styles/tokens.css da design/tokens.json, copia di quello del design system.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const reference = (value) => value.replace(/^\{(.+)\}$/, "var(--$1)");

function colors(tokens, theme) {
  return tokens.map((t) => `  --${t.name}: ${reference(t.value[theme])};`);
}

export function tokensToCss(tokens) {
  const sizes = [tokens.spacing, tokens.radius, tokens.linea].flatMap((group) =>
    group.tokens.map((t) => `  --${t.name}: ${t.value};`),
  );
  const styles = tokens.type.groups.flatMap((group) =>
    group.styles.map(
      (s) => `.${s.name} {
  font-family: var(--font-${group.family});
  font-size: ${s.fontSize};
  line-height: ${s.lineHeight};
  font-weight: ${s.fontWeight};
}`,
    ),
  );
  return `/* Generato da scripts/tokens.mjs. Non modificare a mano: usa npm run tokens. */
:root {
  color-scheme: light;
${[...colors(tokens.color.tokens, "giorno"), ...sizes].join("\n")}
}

@media (prefers-color-scheme: dark) {
  :root {
    color-scheme: dark;
${colors(tokens.color.tokens, "notte").map((line) => `  ${line}`).join("\n")}
  }
}

${styles.join("\n\n")}
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const tokens = JSON.parse(readFileSync("design/tokens.json", "utf8"));
  writeFileSync("src/styles/tokens.css", tokensToCss(tokens));
}
