import { expect, test, type Browser } from "@playwright/test";
import { createLeague, newEmail, openEnrollment, readInviteCode, register, revealTeams, signIn } from "./helpers";

async function newPerson(browser: Browser) {
  const context = await browser.newContext();
  return context.newPage();
}

test("crea la lega cambiando le regole proposte", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Crea la tua lega" }).click();
  await signIn(page, newEmail());
  await page.getByLabel("Il tuo nome").fill("Agnese");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page).toHaveURL("/leghe/nuova");

  // I valori proposti ci sono già. Un errore si spiega accanto al campo e non cancella il resto.
  await expect(page.getByLabel("Nomi per squadra, da 3 a 20")).toHaveValue("10");
  await expect(page.getByLabel("100 meno l’età")).toBeChecked();
  await expect(page.getByLabel("Vale doppio")).toBeChecked();
  await expect(page.getByLabel("Ammesso")).toBeChecked();
  await page.getByLabel("Punti fissi", { exact: true }).check();
  await page.getByLabel("Quanti punti fissi").fill("50");
  await page.getByLabel("Vietato").check();
  await page.getByLabel("Nomi per squadra, da 3 a 20").fill("21");
  await page.getByRole("button", { name: "Togli tutti i bonus" }).click();
  await page.getByRole("button", { name: "Aggiungi un bonus" }).click();
  await page.getByRole("button", { name: "Aggiungi un bonus" }).click();
  await page.getByRole("group", { name: "Bonus 2" }).getByLabel("Nome").fill("Compleanno");
  await page.getByRole("group", { name: "Bonus 2" }).getByLabel("Punti").fill("5");
  await page.getByRole("button", { name: "Togli il bonus 1" }).click();
  await page.getByRole("button", { name: "Crea la lega" }).click();
  await expect(page.getByText("Scrivi un nome da 2 a 40 caratteri.")).toBeVisible();
  await expect(page.getByText("Scegli da 3 a 20 nomi.")).toBeVisible();
  await expect(page.getByLabel("Nome della lega")).toBeFocused();
  await expect(page.getByLabel("Vietato")).toBeChecked();
  await expect(page.getByLabel("Quanti punti fissi")).toHaveValue("50");

  await page.getByLabel("Fine della lega").fill("2030-02-01");
  await page.getByLabel("Inizio della lega").fill("2030-02-01");
  await page.getByRole("button", { name: "Crea la lega" }).click();
  await expect(page.getByText("Scegli un giorno dopo l’inizio.")).toBeVisible();
  await page.getByLabel("Inizio della lega").fill("2030-01-08");
  await page.getByLabel("Nome della lega").fill("I Bravi di Lecco");
  await page.getByLabel("Nomi per squadra, da 3 a 20").fill("5");
  await page.getByRole("button", { name: "Crea la lega" }).click();
  await expect(page.getByRole("heading", { name: "I Bravi di Lecco" })).toBeVisible();
  await expect(page.getByText("In preparazione")).toBeVisible();
  await expect(page.getByText("Inizio previsto: 8 gennaio 2030")).toBeVisible();
  await expect(page.getByText("50 fissi")).toBeVisible();
  await expect(page.getByText("vietato")).toBeVisible();
  await expect(page.getByText("Bonus: Compleanno")).toBeVisible();

  await page.getByRole("link", { name: "Cambia le regole" }).click();
  await expect(page.getByLabel("Quanti punti fissi")).toHaveValue("50");
  await page.getByLabel("100 meno l’età").check();
  await page.getByLabel("Nessuno").check();
  await page.getByRole("button", { name: "Salva le regole" }).click();
  await expect(page.getByText("100 meno l’età")).toBeVisible();
  await expect(page.getByText("nessuno", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Indietro" }).click();
  await expect(page.getByRole("link", { name: /I Bravi di Lecco/ })).toBeVisible();
});

test("invita con il link, disattiva il codice e toglie una persona", async ({ page, browser }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await register(page, "Agnese");
  await createLeague(page, "Il Lazzaretto");
  const league = page.url();
  const oldCode = await openEnrollment(page);
  await expect(page.getByText("Iscrizioni aperte")).toBeVisible();

  await page.getByRole("button", { name: "Disattiva il codice" }).click();
  await expect(page.getByRole("heading", { name: "Codice disattivato" })).toBeVisible();
  const renzo = await newPerson(browser);
  await renzo.goto(`/invito/${oldCode}`);
  await expect(renzo.getByText("Questo invito non vale più")).toBeVisible();

  await page.getByRole("button", { name: "Crea un codice nuovo" }).click();
  const code = await readInviteCode(page);
  expect(code).not.toBe(oldCode);
  await page.getByRole("button", { name: "Copia l’invito" }).click();
  await expect(page.getByText("Invito copiato.")).toBeVisible();
  const message = await page.evaluate(() => navigator.clipboard.readText());
  expect(message).toContain(`/invito/${code}`);

  // Renzo non è registrato: vede la lega e le regole, ma non chi gioca.
  await renzo.goto(message.match(/https?:\S+/)![0]);
  await expect(renzo.getByText("Agnese ti invita nella lega", { exact: true })).toBeVisible();
  await expect(renzo.getByRole("heading", { name: "Il Lazzaretto" })).toBeVisible();
  await expect(renzo.getByText("100 meno l’età")).toBeVisible();
  await expect(renzo.getByText("Inizio", { exact: true })).toBeVisible();
  await expect(renzo.getByText("Giocatori")).toHaveCount(0);
  expect(await renzo.content()).not.toContain("@example.com");

  // Crea l'account e arriva subito nella lega.
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await signIn(renzo, newEmail());
  await renzo.getByLabel("Il tuo nome").fill("Renzo");
  await renzo.getByRole("button", { name: "Continua" }).click();
  await expect(renzo).toHaveURL(league);
  await expect(renzo.getByText("Renzo (tu)")).toBeVisible();
  await expect(renzo.getByText(code)).toHaveCount(0);
  await expect(renzo.getByRole("link", { name: /Gestisci|Cambia/ })).toHaveCount(0);
  await renzo.goto(`${league}/regole`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();

  await page.reload();
  await page.getByRole("link", { name: "Gestisci Renzo" }).click();
  await page.getByRole("button", { name: "Togli dalla lega" }).click();
  await expect(page).toHaveURL(league);
  await expect(page.getByText("Renzo")).toHaveCount(0);
  await renzo.goto(league);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();
});

test("chi ha già un account entra scrivendo il codice e riceve il ruolo", async ({ page, browser }) => {
  await register(page, "Agnese");
  await createLeague(page, "Quelli del Griso");
  const league = page.url();
  const code = await openEnrollment(page);

  const lucia = await newPerson(browser);
  await register(lucia, "Lucia");
  await lucia.goto(league);
  await expect(lucia.getByText("Questa pagina è passata a miglior vita")).toBeVisible();

  await lucia.goto("/");
  await lucia.getByRole("link", { name: "Entra con un codice" }).click();
  await lucia.getByLabel("Codice della lega").fill("K7QM");
  await lucia.getByRole("button", { name: "Vedi la lega" }).click();
  await expect(lucia.getByText("Il codice ha 8 tra lettere e numeri")).toBeVisible();
  await lucia.getByLabel("Codice della lega").fill("ZZZZ-ZZZZ");
  await lucia.getByRole("button", { name: "Vedi la lega" }).click();
  await expect(lucia.getByText("Questo codice non apre nessuna lega")).toBeVisible();
  await lucia.getByLabel("Codice della lega").fill(code.toLowerCase().replace("-", " "));
  await lucia.getByRole("button", { name: "Vedi la lega" }).click();
  await lucia.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(lucia).toHaveURL(league);

  await page.reload();
  await page.getByRole("link", { name: "Gestisci Lucia" }).click();
  await page.getByRole("button", { name: "Passa il ruolo" }).click();
  await expect(page).toHaveURL(league);
  await expect(page.getByText("Lucia")).toBeVisible();
  await expect(page.getByText(code)).toHaveCount(0);
  await lucia.reload();
  await expect(lucia.getByText(code)).toBeVisible();
});

test("chi esce torna con il suo account e finisce subito nella lega", async ({ page, browser }) => {
  await register(page, "Agnese");
  await createLeague(page, "La Vigna di Renzo");
  const code = await openEnrollment(page);

  const lucia = await newPerson(browser);
  const email = newEmail();
  await lucia.goto("/accedi");
  await signIn(lucia, email);
  await lucia.getByLabel("Il tuo nome").fill("Lucia");
  await lucia.getByRole("button", { name: "Continua" }).click();
  await lucia.getByRole("link", { name: "Il tuo profilo" }).click();
  await lucia.getByRole("button", { name: "Esci" }).click();
  await expect(lucia.getByRole("link", { name: "Ho già un account" })).toBeVisible();

  await lucia.goto(`/invito/${code}`);
  await lucia.getByRole("button", { name: "Entra nella lega" }).click();
  await signIn(lucia, email, 2);
  await expect(lucia).toHaveURL(page.url());
  await expect(lucia.getByText("Lucia (tu)")).toBeVisible();
});

test("a lega partita il vecchio invito riporta chi gioca alle sue leghe", async ({ page, browser }) => {
  await register(page, "Agnese");
  await createLeague(page, "La vigna di Renzo");
  const league = page.url();
  const code = await openEnrollment(page);
  await revealTeams(page);
  await page.getByRole("link", { name: "Vai all’avvio" }).click();
  await page.getByRole("button", { name: "Avvia adesso" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
  await page.goto(`${league}/avvia`);
  await expect(page).toHaveURL(league);

  await page.goto(`/invito/${code}`);
  await page.getByRole("link", { name: "Vai alle tue leghe" }).click();
  await expect(page.getByRole("link", { name: /La vigna di Renzo/ })).toBeVisible();

  const stranger = await newPerson(browser);
  await stranger.goto(`/invito/${code}`);
  await expect(stranger.getByText("Questo invito non vale più")).toBeVisible();
  await expect(stranger.getByRole("link", { name: "Vai alle tue leghe" })).toHaveCount(0);
});

test("punti e conteggi restano su una riga anche con nomi lunghi", async ({ page }) => {
  await register(page, "Agnese Mondella detta la buona");
  await createLeague(page, "La Compagnia dei Promessi Sposi di Lecco");
  await openEnrollment(page);
  await page.getByRole("link", { name: "Vai a scoprirle" }).click();
  const count = await page.getByText("0 di 10").boundingBox();
  expect(count!.height).toBeLessThan(30);
});
