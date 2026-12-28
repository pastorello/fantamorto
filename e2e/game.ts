import { execFileSync } from "node:child_process";
import { expect, type Browser, type Page } from "@playwright/test";
import { createLeague, openEnrollment, register, revealTeams, voteTeam } from "./helpers";

export const DATABASE = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
export const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());
export const age = Number(today.slice(0, 4)) - 1950;

export type Person = { id: string; name: string };

/** Aggiunge o cambia una persona nella finta Wikidata. È nata il 1° gennaio 1950. */
export async function wikidata(person: Partial<Person> & { born?: string; died?: string }): Promise<Person> {
  const body = JSON.stringify({ born: "1950-01-01", description: "personaggio", ...person });
  return (await fetch("http://localhost:3002/persone", { method: "POST", body })).json();
}

/** Un nome che nessun altro test usa: le persone sono in comune tra le leghe e le ricerche. */
export const unique = (name: string) => `${name} ${Math.random().toString(36).replace(/[^a-z]/g, "").slice(0, 8)}`;

/** Fa passare un giorno per queste persone, poi esegue il controllo come lo chiede il database. */
export async function runDailyCheck(...people: Person[]) {
  const ids = people.map(({ id }) => `'${id}'`).join(",");
  execFileSync("psql", [
    DATABASE,
    "-qc",
    `update public.people set checked_at = checked_at - interval '1 day' where id in (${ids})`,
  ]);
  await runJob("decessi");
}

/** Esegue un lavoro a orario come lo chiama il database. */
export async function runJob(name: string) {
  const response = await fetch(`http://localhost:3000/api/lavori/${name}`, {
    method: "POST",
    headers: { Authorization: "Bearer segreto-finto-solo-per-le-prove-in-locale" },
  });
  expect(response.status).toBe(200);
}

/** Aggiunge questi nomi alla squadra di chi guarda, e sceglie il capitano. */
export async function pick(page: Page, league: string, people: Person[], captain: Person) {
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
export async function startedLeague(page: Page, browser: Browser) {
  const [rodrigo, nibbio, tramaglino, borromeo] = await Promise.all(
    ["Don Rodrigo", "Il Nibbio", "Lorenzo Tramaglino", "Federigo Borromeo"].map((name) => wikidata({ name: unique(name) })),
  );
  const agneseEmail = await register(page, "Agnese");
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
  const renzoEmail = await register(renzo, "Renzo");
  await renzo.goto(`/invito/${code}`);
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(renzo).toHaveURL(league);
  await renzo.goto(`${league}/avvia`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();
  await pick(renzo, league, [rodrigo, tramaglino, borromeo], tramaglino);

  await page.goto(league);
  await revealTeams(page);
  await voteTeam(page, league, "Renzo");
  await voteTeam(renzo, league, "Agnese");
  await page.goto(league);
  await page.getByRole("link", { name: "Vai all’avvio" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Agnese (tu)" })).toContainText("2 di 3");
  await expect(page.getByText("Renzo")).toHaveCount(0);
  await page.getByRole("button", { name: "Avvia adesso" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
  return { league, renzo, agneseEmail, renzoEmail, rodrigo, nibbio, tramaglino, borromeo };
}
