import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";

const MAILPIT = "http://127.0.0.1:54324/api/v1";

export const newEmail = () => `renzo-${randomUUID()}@example.com`;

/** Legge dalla casella di prova locale l'ultimo codice, aspettando che ne arrivino `count`. */
export async function readCode(email: string, count = 1): Promise<string> {
  let code = "";
  await expect(async () => {
    const query = encodeURIComponent(`to:"${email}"`);
    const found = await (await fetch(`${MAILPIT}/search?query=${query}`)).json();
    expect(found.messages).toHaveLength(count);
    const message = await (await fetch(`${MAILPIT}/message/${found.messages[0].ID}`)).json();
    expect(message.Subject).toBe("Il tuo codice per il Fantamorto");
    code = message.Text.match(/\b\d{6}\b/)[0];
  }).toPass({ timeout: 10_000 });
  return code;
}

export async function signIn(page: Page, email: string, count = 1) {
  await page.getByLabel("La tua email").fill(email);
  await page.getByRole("button", { name: "Mandami il codice" }).click();
  await page.getByLabel("Codice di 6 cifre").fill(await readCode(email, count));
  await page.getByRole("button", { name: "Entra" }).click();
}

/** Una persona nuova, con il suo account e il suo nome, sulla pagina iniziale. Restituisce la sua email. */
export async function register(page: Page, name: string): Promise<string> {
  const email = newEmail();
  await page.goto("/accedi");
  await signIn(page, email);
  await page.getByLabel("Il tuo nome").fill(name);
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByRole("heading", { name: `Ciao, ${name}` })).toBeVisible();
  return email;
}

/** Una lega con le regole più semplici: il regolamento già compilato si prova in `regolamento.spec.ts`. */
export async function createLeague(page: Page, name: string) {
  await page.goto("/leghe/nuova");
  await page.getByLabel("Morte maledetta").uncheck();
  await page.getByLabel("Local").uncheck();
  await page.getByRole("button", { name: "Togli tutti i bonus" }).click();
  await page.getByLabel("Nome della lega").fill(name);
  await page.getByRole("button", { name: "Crea la lega" }).click();
  await expect(page.getByText("In preparazione")).toBeVisible();
}

export async function openEnrollment(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Apri le iscrizioni" }).click();
  return readInviteCode(page);
}

/** Chi amministra chiude le iscrizioni e mostra le squadre a tutti. */
export async function revealTeams(page: Page) {
  await page.getByRole("link", { name: "Vai a scoprirle" }).click();
  await page.getByRole("button", { name: "Scopri le squadre" }).click();
  await expect(page.getByText("Squadre da approvare")).toBeVisible();
}

/** Risponde sulla squadra di un altro: i nomi in `rejected` non vanno bene, gli altri sì. */
export async function voteTeam(page: Page, league: string, player: string, rejected: string[] = []) {
  await page.goto(league);
  await page.getByRole("link", { name: player, exact: true }).click();
  await expect(page.getByRole("heading", { name: `La squadra di ${player}` })).toBeVisible();
  // Toglie i segni di una risposta precedente.
  for (const mark of await page.getByRole("checkbox").all()) await mark.uncheck();
  for (const name of rejected) await page.getByLabel(name).check();
  await page
    .getByRole("button", { name: rejected.length === 0 ? "Approva la squadra" : /^Respingi/ })
    .click();
  await expect(page.getByText("Risposta salvata.")).toBeVisible();
}

export async function readInviteCode(page: Page): Promise<string> {
  const code = page.getByText(/^[2-9A-Z]{4}-[2-9A-Z]{4}$/);
  await expect(code).toBeVisible();
  return code.innerText();
}
