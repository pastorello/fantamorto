import { expect, test, type Browser, type Page } from "@playwright/test";
import { pick, unique, wikidata } from "./game";
import { createLeague, openEnrollment, register, revealTeams, voteTeam } from "./helpers";

async function join(browser: Browser, code: string, league: string, name: string): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await register(page, name);
  await page.goto(`/invito/${code}`);
  await page.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(page).toHaveURL(league);
  return page;
}

const people = (...names: string[]) => Promise.all(names.map((name) => wikidata({ name: unique(name) })));

test("scoperte le squadre si vota: il nome respinto a maggioranza si sostituisce, poi si parte", async ({ page, browser }) => {
  test.slow();
  const [griso, bettina, tonio, menico] = await people("Il Griso", "Bettina", "Tonio", "Menico");
  await register(page, "Agnese");
  await createLeague(page, "Quelli di Olate");
  const league = page.url();
  const code = await openEnrollment(page);
  const renzo = await join(browser, code, league, "Renzo");
  const lucia = await join(browser, code, league, "Lucia");
  const perpetua = await join(browser, code, league, "Perpetua");
  await pick(renzo, league, [griso, bettina], griso);

  // Prima di scoprirle, le squadre degli altri non si aprono.
  await page.goto(`${league}/scopri`);
  await expect(page.getByText("Per approvare un nome serve la maggioranza dei giocatori.")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Renzo" })).toContainText("2 di 10");
  await page.goto(league);
  await expect(page.getByRole("link", { name: "Renzo", exact: true })).toHaveCount(0);
  await renzo.goto(`${league}/scopri`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();

  await page.goto(league);
  await revealTeams(page);
  const row = (one: Page) => one.getByRole("listitem").filter({ has: one.getByRole("link", { name: "Renzo", exact: true }) });
  await expect(row(page)).toContainText("Da guardare. 2 nomi in attesa");
  await expect(page.getByRole("button", { name: "Disattiva il codice" })).toHaveCount(0);

  // Non si parte finché manca una risposta, e si sa di chi.
  await page.getByRole("link", { name: "Vai all’avvio" }).click();
  await expect(page.getByText(/^Devono ancora rispondere: .*Lucia/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Avvia adesso" })).toHaveCount(0);

  await voteTeam(page, league, "Renzo", [griso.name]);
  await page.goto(league);
  await expect(row(page)).toContainText("Hai risposto. 2 nomi in attesa");
  await voteTeam(lucia, league, "Renzo", [griso.name]);
  await lucia.goto(league);
  await expect(row(lucia)).toContainText("Hai risposto. 1 nome respinto");
  await voteTeam(perpetua, league, "Renzo");

  // Renzo cambia solo quel nome, e il capitano va scelto di nuovo.
  await renzo.goto(league);
  await expect(renzo.getByText("Un tuo nome è stato respinto. Sostituiscilo.")).toBeVisible();
  await renzo.getByRole("link", { name: "Guarda la squadra" }).click();
  await expect(renzo.getByText("Respinto. Toglilo e scegli un altro nome.")).toBeVisible();
  await expect(renzo.getByRole("button", { name: `Togli ${bettina.name}` })).toHaveCount(0);
  await expect(renzo.getByRole("button", { name: /^Fai capitano/ })).toHaveCount(0);
  await renzo.getByRole("button", { name: `Togli ${griso.name}` }).click();
  await expect(renzo.getByText(griso.name)).toHaveCount(0);
  await pick(renzo, league, [tonio], tonio);
  await expect(renzo.getByRole("button", { name: /^Fai capitano/ })).toHaveCount(0);

  // Il nome nuovo si guarda da capo. Chi cambia idea la cambia finché non si parte.
  await page.goto(league);
  await expect(row(page)).toContainText("Da guardare. 1 nome in attesa");
  await voteTeam(page, league, "Renzo", [tonio.name]);
  await page.reload();
  await expect(page.getByLabel(tonio.name)).toBeChecked();
  await page.getByLabel(tonio.name).uncheck();
  await page.getByRole("button", { name: "Approva la squadra" }).click();
  await expect(page.getByText("Risposta salvata.")).toBeVisible();
  await voteTeam(lucia, league, "Renzo");
  await lucia.goto(league);
  await expect(row(lucia)).toContainText("Hai risposto. Approvata");
  await renzo.goto(league);
  await expect(renzo.getByText("I tuoi nomi sono approvati.")).toBeVisible();

  // Una pagina rimasta indietro non approva un nome che non mostrava.
  await perpetua.goto(`${league}/squadra`);
  await pick(perpetua, league, [menico], menico);
  await page.goto(`${league}/avvia`);
  await expect(page.getByText("Manca ancora qualche risposta")).toBeVisible();
  await voteTeam(page, league, "Perpetua");
  await voteTeam(renzo, league, "Perpetua");
  await page.goto(`${league}/avvia`);
  await page.getByRole("button", { name: "Avvia adesso" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
  await page.goto(`${league}/squadre`);
  await page.getByRole("link", { name: "Renzo" }).click();
  await expect(page.getByText(tonio.name)).toBeVisible();
  await expect(page.getByText(griso.name)).toHaveCount(0);
});

test("se decide chi amministra, gli altri guardano e basta", async ({ page, browser }) => {
  const [griso] = await people("Il Griso");
  await register(page, "Agnese");
  await createLeague(page, "I Bravi di Lecco");
  await page.getByRole("link", { name: "Cambia le regole" }).click();
  await page.getByLabel("Solo chi amministra").check();
  await page.getByRole("button", { name: "Salva le regole" }).click();
  await expect(page.locator("dl div", { hasText: "Approvazione delle squadre" })).toContainText("chi amministra");
  const league = page.url();
  const code = await openEnrollment(page);
  const renzo = await join(browser, code, league, "Renzo");
  const lucia = await join(browser, code, league, "Lucia");
  await pick(renzo, league, [griso], griso);

  await page.goto(`${league}/scopri`);
  await expect(page.getByText("I nomi li approvi solo tu, che amministri.")).toBeVisible();
  await page.goto(league);
  await revealTeams(page);

  await lucia.goto(league);
  await expect(lucia.getByText("Le approva chi amministra. Tu puoi guardarle.")).toBeVisible();
  await lucia.getByRole("link", { name: "Renzo", exact: true }).click();
  await expect(lucia.getByText("in attesa")).toBeVisible();
  await expect(lucia.getByRole("button", { name: "Approva la squadra" })).toHaveCount(0);
  await renzo.goto(league);
  await expect(renzo.getByText("Aspetta l’approvazione di chi amministra.")).toBeVisible();

  await page.goto(`${league}/avvia`);
  await expect(page.getByText("Ci sono nomi che non hai ancora guardato.")).toBeVisible();
  await voteTeam(page, league, "Renzo", [griso.name]);
  await renzo.reload();
  await expect(renzo.getByText("Un tuo nome è stato respinto.")).toBeVisible();
  await page.goto(`${league}/avvia`);
  await expect(page.getByRole("button", { name: "Avvia adesso" })).toBeVisible();
  await voteTeam(page, league, "Renzo");
  await page.goto(`${league}/avvia`);
  await page.getByRole("button", { name: "Avvia adesso" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
});
