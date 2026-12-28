import { execFileSync } from "node:child_process";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { createLeague, openEnrollment, register } from "./helpers";

const DATABASE = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
const age = Number(today.slice(0, 4)) - 1950;

type Person = { id: string; name: string };

/** Aggiunge o cambia una persona nella finta Wikidata. È nata il 1° gennaio 1950. */
async function wikidata(person: Partial<Person> & { died?: string }): Promise<Person> {
  const body = JSON.stringify({ born: "1950-01-01", description: "personaggio", ...person });
  return (await fetch("http://localhost:3002/persone", { method: "POST", body })).json();
}

/** Un nome che nessun altro test usa: le persone sono in comune tra le leghe e le ricerche. */
const unique = (name: string) => `${name} ${Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 8)}`;

/** Fa passare un giorno per queste persone, poi esegue il controllo come lo chiede il database. */
async function runDailyCheck(...people: Person[]) {
  const ids = people.map(({ id }) => `'${id}'`).join(",");
  execFileSync("psql", [
    DATABASE,
    "-qc",
    `update public.people set checked_at = checked_at - interval '1 day' where id in (${ids})`,
  ]);
  const response = await fetch("http://localhost:3000/api/lavori/decessi", {
    method: "POST",
    headers: { Authorization: "Bearer segreto-finto-solo-per-le-prove-in-locale" },
  });
  expect(response.status).toBe(200);
}

async function pick(page: Page, league: string, people: Person[], captain: Person) {
  for (const { name } of people) {
    await page.goto(`${league}/squadra/cerca?q=${encodeURIComponent(name)}`);
    await page.getByRole("button", { name: `Aggiungi ${name}` }).click();
    await expect(page.getByText("Già nella tua squadra")).toBeVisible();
  }
  await page.goto(`${league}/squadra`);
  await page.getByRole("button", { name: `Fai capitano ${captain.name}` }).click();
  await expect(page.getByText("Capitano, vale doppio")).toBeVisible();
}

/** Una lega avviata: Agnese con due nomi, Renzo con tre. Hanno in comune il primo. */
async function startedLeague(page: Page, browser: Browser) {
  const [rodrigo, nibbio, tramaglino, borromeo] = await Promise.all(
    ["Don Rodrigo", "Il Nibbio", "Lorenzo Tramaglino", "Federigo Borromeo"].map((name) => wikidata({ name: unique(name) })),
  );
  await register(page, "Agnese");
  await createLeague(page, "Quelli di Olate");
  await page.getByRole("link", { name: "Cambia le regole" }).click();
  await page.getByLabel("Nomi per squadra, da 3 a 20").fill("3");
  await page.getByRole("button", { name: "Aggiungi un bonus" }).click();
  await page.getByRole("group", { name: "Bonus 1" }).getByLabel("Nome").fill("Compleanno");
  await page.getByRole("group", { name: "Bonus 1" }).getByLabel("Punti").fill("5");
  await page.getByRole("button", { name: "Salva le regole" }).click();
  await expect(page.getByText("In preparazione")).toBeVisible();
  const league = page.url();
  const code = await openEnrollment(page);
  await pick(page, league, [rodrigo, nibbio], rodrigo);

  const renzo = await (await browser.newContext()).newPage();
  await register(renzo, "Renzo");
  await renzo.goto(`/invito/${code}`);
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(renzo).toHaveURL(league);
  await renzo.goto(`${league}/avvia`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();
  await pick(renzo, league, [rodrigo, tramaglino, borromeo], tramaglino);

  await page.goto(league);
  await page.getByRole("link", { name: "Vai all’avvio" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Agnese (tu)" })).toContainText("2 di 3");
  await expect(page.getByText("Renzo")).toHaveCount(0);
  await page.getByRole("button", { name: "Avvia adesso" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
  return { league, renzo, rodrigo, nibbio, tramaglino, borromeo };
}

test("dall'avvio al primo decesso confermato, con i punti giusti", async ({ page, browser }) => {
  const { league, renzo, rodrigo, tramaglino } = await startedLeague(page, browser);

  // Le squadre si vedono tutte e non si cambiano più.
  await renzo.goto(league);
  await renzo.getByRole("link", { name: "Squadre" }).click();
  await renzo.getByRole("link", { name: "Agnese" }).click();
  await expect(renzo.getByRole("listitem").filter({ hasText: rodrigo.name })).toContainText("Capitano, vale doppio");
  await renzo.goto(`${league}/squadra`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();
  await renzo.goto(`${league}/regole`);
  await expect(renzo.getByText("100 meno l’età")).toBeVisible();
  await expect(renzo.getByRole("link", { name: "Segnala un decesso" })).toHaveCount(0);

  // Due controlli nello stesso giorno: una sola proposta, solo per chi amministra.
  await wikidata({ id: rodrigo.id, died: today });
  await runDailyCheck(rodrigo);
  await runDailyCheck(rodrigo);
  await renzo.goto(league);
  await expect(renzo.getByText("Decesso da confermare")).toHaveCount(0);
  await expect(renzo.getByText("Sono ancora tutti vivi")).toBeVisible();
  await page.goto("/");
  await expect(page.getByText("1 decesso da confermare")).toBeVisible();
  await page.goto(league);
  await expect(page.getByText("Decesso da confermare")).toHaveCount(1);
  const card = page.getByRole("region", { name: rodrigo.name });
  await expect(card).toContainText(`${age} anni, in 2 squadre.`);
  await expect(card).toContainText("si conferma da solo tra 7 giorni");
  await expect(card.getByRole("link", { name: "Fonte: Wikidata" })).toHaveAttribute(
    "href",
    `https://www.wikidata.org/wiki/${rodrigo.id}`,
  );
  await card.getByLabel("Compleanno").check();
  await card.getByRole("button", { name: "Conferma" }).click();

  // Il manifesto e il conto: 100 meno l'età, doppio per il capitano, più il bonus.
  const base = 100 - age;
  await expect(page.getByRole("heading", { name: rodrigo.name })).toBeVisible();
  await expect(page.getByText(`Agnese, +${base * 2 + 5}`)).toBeVisible();
  await expect(page.getByText(`Renzo, +${base + 5}`)).toBeVisible();
  await expect(page.getByText("Confermato da Agnese.")).toBeVisible();

  await renzo.reload();
  await expect(renzo.getByRole("listitem").nth(0)).toContainText("Agnese");
  await expect(renzo.getByRole("listitem").nth(0).getByLabel(`${base * 2 + 5} punti`)).toBeVisible();
  await expect(renzo.getByRole("listitem").nth(1).getByLabel(`${base + 5} punti`)).toBeVisible();
  await expect(renzo.getByText("Punti per Agnese e Renzo.")).toBeVisible();

  // Una segnalazione a mano: serve una fonte, e la classifica si ribalta.
  await page.goto(`${league}/segnala`);
  await page.getByLabel("Chi è morto").selectOption({ label: tramaglino.name });
  await page.getByLabel("Giorno del decesso").fill(today);
  await page.getByLabel("Link a una fonte").fill("non è un link");
  await page.getByRole("button", { name: "Segnala e conferma" }).click();
  await expect(page.getByText("Incolla l’indirizzo completo di una pagina")).toBeVisible();
  await page.getByLabel("Link a una fonte").fill("https://example.com/necrologio");
  await page.getByRole("button", { name: "Segnala e conferma" }).click();
  await expect(page.getByRole("link", { name: "Apri la fonte" })).toHaveAttribute("href", "https://example.com/necrologio");
  await renzo.reload();
  await expect(renzo.getByRole("listitem").nth(0)).toContainText("Renzo");
  await expect(renzo.getByRole("listitem").nth(0).getByLabel(`${base * 3 + 5} punti`)).toBeVisible();
});

test("una proposta falsa si respinge, una senza giorno chiede la data", async ({ page, browser }) => {
  const { league, nibbio, borromeo } = await startedLeague(page, browser);
  await wikidata({ id: nibbio.id, died: today });
  await wikidata({ id: borromeo.id, died: today.slice(0, 4) });
  await runDailyCheck(nibbio, borromeo);
  await page.goto(league);
  await page.getByRole("region", { name: nibbio.name }).getByRole("button", { name: "Non è vero" }).click();
  await expect(page.getByRole("region", { name: nibbio.name })).toHaveCount(0);

  const card = page.getByRole("region", { name: borromeo.name });
  await expect(card).toContainText("Wikidata non dice il giorno.");
  await card.getByRole("button", { name: "Conferma" }).click();
  await expect(card.getByText("Scrivi il giorno del decesso.")).toBeVisible();
  await card.getByLabel("Giorno del decesso").fill(today);
  await card.getByRole("button", { name: "Conferma" }).click();
  await expect(page.getByText(`Renzo, +${100 - age}`)).toBeVisible();

  // Il giorno dopo la proposta respinta non torna.
  await runDailyCheck(nibbio);
  await page.goto(league);
  await expect(page.getByText("Decesso da confermare")).toHaveCount(0);
});

test("il controllo giornaliero lo chiama solo chi ha il segreto", async ({ request }) => {
  expect((await request.post("/api/lavori/decessi")).status()).toBe(401);
  const wrong = await request.post("/api/lavori/decessi", { headers: { Authorization: "Bearer sbagliato" } });
  expect(wrong.status()).toBe(401);
  expect((await request.get("/api/lavori/decessi")).status()).toBe(405);
});
