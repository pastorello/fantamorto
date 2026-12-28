import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { age, DATABASE, runDailyCheck, startedLeague, today, wikidata } from "./game";

const sql = (query: string) => execFileSync("psql", [DATABASE, "-qAtc", query], { encoding: "utf8" });

/** Sposta la lega nel passato: è finita da `days` giorni. Poi passa il lavoro che chiude le leghe. */
function endLeague(league: string, days: number) {
  const id = league.split("/").at(-1);
  sql(`update public.leagues set started_on = private.today() - 200 where id = '${id}';
    update public.league_rules set starts_on = private.today() - 200, ends_on = private.today() - ${days}
      where league_id = '${id}';
    update public.death_events set died_on = private.today() - 100 where league_id = '${id}';
    select private.finish_leagues();`);
}

test("la lega finisce, mostra il podio e ne genera un'altra", async ({ page, browser }) => {
  const { league, renzo, rodrigo } = await startedLeague(page, browser);
  await wikidata({ id: rodrigo.id, died: today });
  await runDailyCheck(rodrigo);
  await page.goto(league);
  await page.getByRole("button", { name: "Conferma" }).click();
  await expect(page.getByText(`Agnese, +${(100 - age) * 2}`)).toBeVisible();

  endLeague(league, 3);
  await renzo.goto(league);
  await expect(renzo.getByRole("heading", { name: "Il podio, per ora" })).toBeVisible();
  await expect(renzo.getByText("si può ancora confermare chi è morto prima")).toBeVisible();
  await page.goto(league);
  await expect(page.getByRole("button", { name: "Ripeti la lega" })).toHaveCount(0);

  endLeague(league, 8);
  await renzo.goto(league);
  await expect(renzo.getByRole("heading", { name: "Il podio", exact: true })).toBeVisible();
  await expect(renzo.getByRole("listitem").nth(0)).toContainText("1° posto");
  await expect(renzo.getByRole("listitem").nth(0)).toContainText("Agnese");
  await expect(renzo.getByRole("listitem").nth(1)).toContainText("Renzo");
  await expect(renzo.getByRole("button", { name: "Ripeti la lega" })).toHaveCount(0);

  await page.goto(league);
  await page.getByRole("button", { name: "Ripeti la lega" }).click();
  await expect(page.getByText("In preparazione")).toBeVisible();
  await expect(page.getByText("Bonus: Compleanno")).toBeVisible();
  const repeated = page.url();
  expect(repeated).not.toBe(league);
  await renzo.goto("/");
  await expect(renzo.getByText("Si ricomincia")).toHaveCount(0);
  await page.getByRole("button", { name: "Apri le iscrizioni" }).click();
  await expect(page.getByText("Codice")).not.toHaveCount(0);
  await renzo.goto("/");
  await renzo.getByRole("link", { name: "Agnese ripete la lega e ti aspetta" }).click();
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(renzo).toHaveURL(repeated);
});

test("un account cancellato non lascia email né nome, e la classifica resta", async ({ page, browser }) => {
  const { league, renzo, renzoEmail, tramaglino } = await startedLeague(page, browser);
  await wikidata({ id: tramaglino.id, died: today });
  await runDailyCheck(tramaglino);
  await page.goto(league);
  await page.getByRole("button", { name: "Conferma" }).click();
  await expect(page.getByText(`Renzo, +${(100 - age) * 2}`)).toBeVisible();

  // Chi amministra deve prima passare il ruolo, sia per uscire sia per cancellarsi.
  await page.goto("/profilo");
  await page.getByRole("link", { name: "Cancella l’account" }).click();
  await expect(page.getByText("Prima passa il ruolo")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancella l’account" })).toHaveCount(0);
  await page.getByRole("link", { name: "Quelli di Olate" }).click();
  await page.getByRole("link", { name: "Esci dalla lega" }).click();
  await expect(page.getByRole("button", { name: "Esci dalla lega" })).toHaveCount(0);

  await renzo.goto("/profilo/cancella");
  await renzo.getByRole("button", { name: "Cancella l’account" }).click();
  await expect(renzo.getByRole("link", { name: "Crea la tua lega" })).toBeVisible();
  await renzo.goto(league);
  await expect(renzo).toHaveURL(/\/accedi/);
  expect(sql(`select count(*) from auth.users where email = '${renzoEmail}'`).trim()).toBe("0");

  await page.goto(league);
  await expect(page.getByRole("listitem").nth(0)).toContainText("Giocatore uscito");
  await expect(page.getByText("Punti per Giocatore uscito.")).toBeVisible();
  await expect(page.getByText("Renzo", { exact: true })).toHaveCount(0);

  // Rimasta sola, chi amministra può uscire: la lega si cancella.
  await page.goto(`${league}/esci`);
  await page.getByRole("button", { name: "Cancella la lega" }).click();
  await expect(page.getByText("Qui riposa la tua prima lega")).toBeVisible();
});
