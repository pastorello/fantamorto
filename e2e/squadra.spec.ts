import { expect, test, type Page } from "@playwright/test";
import { createLeague, openEnrollment, register } from "./helpers";

async function find(page: Page, text: string) {
  await page.getByLabel("Cerca un personaggio").fill(text);
  await page.getByRole("button", { name: "Cerca", exact: true }).click();
}

async function add(page: Page, text: string, name = text) {
  await find(page, text);
  await page.getByRole("button", { name: `Aggiungi ${name}`, exact: true }).click();
  const row = page.getByRole("listitem").filter({ has: page.getByText(name, { exact: true }) });
  await expect(row).toContainText("Già nella tua squadra");
}

async function createWithRules(page: Page, name: string, change: () => Promise<void>) {
  await createLeague(page, name);
  await page.getByRole("link", { name: "Cambia le regole" }).click();
  await page.getByLabel("Nomi per squadra, da 3 a 20").fill("3");
  await change();
  await page.getByRole("button", { name: "Salva le regole" }).click();
  await expect(page.getByText("In preparazione")).toBeVisible();
}

test("due giocatori completano la squadra e chi amministra vede solo quanti nomi", async ({ page, browser }) => {
  await register(page, "Agnese");
  await createWithRules(page, "Quelli di Olate", async () => {});
  const league = page.url();
  const code = await openEnrollment(page);

  await expect(page.getByText("Ti mancano 3 nomi.")).toBeVisible();
  await page.getByRole("link", { name: "Componi la squadra" }).click();
  await expect(page.getByText("Qui non riposa ancora nessuno")).toBeVisible();
  await page.getByRole("link", { name: "Aggiungi un nome" }).click();

  await find(page, "do");
  await expect(page.getByText("Scrivi almeno tre lettere del nome o del cognome.")).toBeVisible();
  await find(page, "zzzz");
  await expect(page.getByText("Nessuna anima con questo nome")).toBeVisible();
  await find(page, "peste");
  await expect(page.getByText("Wikidata in questo momento non risponde.")).toBeVisible();

  // Prima i cognomi interi. Chi ne scrive solo l'inizio trova tutti.
  await find(page, "sfrondati");
  await expect(page.getByRole("button", { name: /^Aggiungi / })).toHaveCount(5);
  await expect(page.getByText("Egidia Sfrondatini")).toHaveCount(0);
  await find(page, "egidia sfron");
  await expect(page.getByText("Egidia Sfrondatini")).toBeVisible();

  // Chi è morto, minorenne o senza giorno di nascita si vede ma non si sceglie.
  await find(page, "abbondio");
  await expect(page.getByRole("button", { name: /^Aggiungi / })).toHaveCount(1);
  await expect(page.getByRole("listitem").filter({ hasText: "Ludovico" })).toContainText("non è più in vita");
  await expect(page.getByRole("listitem").filter({ hasText: "Menico" })).toContainText("non ha ancora 18 anni");
  await expect(page.getByRole("listitem").filter({ hasText: "Tonio" })).toContainText("il giorno di nascita non è certo");
  await expect(page.getByRole("link", { name: "Dati di Wikidata" })).toBeVisible();
  await add(page, "abbondio", "Don Abbondio");
  await add(page, "galdino", "Fra Galdino");
  await add(page, "griso", "Il Griso");
  await expect(page.getByText("La squadra è al completo.")).toBeVisible();
  await find(page, "perpetua");
  await expect(page.getByText("Perpetua")).toBeVisible();
  await expect(page.getByRole("button", { name: "Aggiungi Perpetua" })).toHaveCount(0);

  await page.getByRole("link", { name: "Torna alla squadra" }).click();
  await expect(page.getByText("3 di 3")).toBeVisible();
  await expect(page.getByText("Ti manca il capitano.")).toBeVisible();
  await page.getByRole("button", { name: "Fai capitano Il Griso" }).click();
  await expect(page.getByRole("listitem").first()).toContainText("Il Griso");
  await expect(page.getByRole("listitem").first()).toContainText("Capitano, vale doppio");
  await page.getByRole("button", { name: "Togli Fra Galdino" }).click();
  await expect(page.getByText("Ti manca un nome.")).toBeVisible();
  await page.getByRole("link", { name: "Aggiungi un nome" }).click();
  await add(page, "prassede", "Donna Prassede");
  await page.getByRole("link", { name: "Torna alla squadra" }).click();
  await expect(page.getByText("È pronta.")).toBeVisible();

  const renzo = await (await browser.newContext()).newPage();
  await register(renzo, "Renzo");
  await renzo.goto(`/invito/${code}`);
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(renzo).toHaveURL(league);
  await expect(renzo.getByText("Agnese").locator("..")).toContainText("squadra pronta");
  await expect(renzo.getByText(/su 3/)).toHaveCount(0);
  await renzo.getByRole("link", { name: "Componi la squadra" }).click();
  await renzo.getByRole("link", { name: "Aggiungi un nome" }).click();
  await add(renzo, "perpetua", "Perpetua");
  await add(renzo, "abbondio", "Don Abbondio");
  await add(renzo, "ferrante", "Don Ferrante");
  await renzo.getByRole("link", { name: "Torna alla squadra" }).click();
  await renzo.getByRole("button", { name: "Fai capitano Perpetua" }).click();
  await expect(renzo.getByText("È pronta.")).toBeVisible();

  await page.goto(league);
  await expect(page.getByText("squadra pronta, 3 su 3")).toHaveCount(2);
  expect(await page.content()).not.toContain("Perpetua");
});

test("con i nomi vietati un nome preso non è più disponibile, senza dire di chi è", async ({ page, browser }) => {
  await register(page, "Agnese");
  await createWithRules(page, "La Malanotte", () => page.getByLabel("Vietato").check());
  const league = page.url();
  const code = await openEnrollment(page);
  await page.goto(`${league}/squadra/cerca`);
  await add(page, "cristoforo", "Fra Cristoforo");

  const renzo = await (await browser.newContext()).newPage();
  await register(renzo, "Renzo");
  await renzo.goto(`/invito/${code}`);
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(renzo).toHaveURL(league);
  await renzo.goto(`${league}/squadra/cerca`);
  await find(renzo, "cristoforo");
  const row = renzo.getByRole("listitem").filter({ hasText: "Fra Cristoforo" });
  await expect(row).toContainText("Non disponibile");
  await expect(row).not.toContainText("Agnese");
  await expect(renzo.getByRole("button", { name: /^Aggiungi / })).toHaveCount(0);

  // Appena torna libero, si può scegliere.
  await page.goto(`${league}/squadra`);
  await page.getByRole("button", { name: "Togli Fra Cristoforo" }).click();
  await expect(page.getByText("Qui non riposa ancora nessuno")).toBeVisible();
  await renzo.reload();
  await add(renzo, "cristoforo", "Fra Cristoforo");
});
