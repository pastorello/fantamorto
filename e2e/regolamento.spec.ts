import { expect, test } from "@playwright/test";
import { runDailyCheck, today, unique, wikidata } from "./game";
import { openEnrollment, register } from "./helpers";

const year = Number(today.slice(0, 4));

test("una lega nuova parte dal regolamento del gruppo, che si può cambiare", async ({ page }) => {
  await register(page, "Agnese");
  await page.goto("/leghe/nuova");
  await page.getByLabel("Nome della lega").fill("I Bravi di Lecco");
  await expect(page.getByLabel("Morte maledetta")).toBeChecked();
  await expect(page.getByLabel("Local")).toBeChecked();
  await expect(page.getByLabel("Patti del gruppo")).toHaveValue(/tre quarti dei giocatori/);

  // Un bonus si apre, si cambia o si toglie.
  await page.getByText("Speedy Gonzalez").click();
  const first = page.getByRole("group", { name: "Bonus 1", exact: true });
  await first.getByLabel("Punti").fill("4");
  await page.getByText("Ciao Darwin").click();
  await page.getByRole("button", { name: "Togli il bonus 13" }).click();
  await page.getByLabel("Patti del gruppo").fill("Niente parenti.\nNiente scuse.");
  await page.getByRole("button", { name: "Crea la lega" }).click();

  await expect(page.getByText("In preparazione")).toBeVisible();
  const rules = page.locator("dl");
  await expect(rules.locator("div", { hasText: "Speedy Gonzalez" })).toContainText("Muore nei primi 30 giorni della lega.");
  await expect(rules.locator("div", { hasText: "Speedy Gonzalez" })).toContainText("+4");
  await expect(rules.locator("div", { hasText: "Morte maledetta" })).toContainText("50% in più");
  await expect(rules.getByText("Ciao Darwin")).toHaveCount(0);
  await expect(page.getByText("Niente scuse.")).toBeVisible();
});

test("il local approvato da tutti gioca, e la morte maledetta vale il 50% in più", async ({ page, browser }) => {
  test.slow();
  const griso = await wikidata({ name: unique("Il Griso"), born: `${year - 35}-01-01` });
  const others = await Promise.all(["Bettina", "Ambrogio Fusella"].map((name) => wikidata({ name: unique(name) })));
  const local = unique("Gervaso");

  await register(page, "Agnese");
  await page.goto("/leghe/nuova");
  await page.getByLabel("Nome della lega").fill("Quelli di Olate");
  await page.getByLabel("Nomi per squadra, da 3 a 20").fill("3");
  await page.getByRole("button", { name: "Crea la lega" }).click();
  const code = await openEnrollment(page);
  const league = page.url();

  const renzo = await (await browser.newContext()).newPage();
  await register(renzo, "Renzo");
  await renzo.goto(`/invito/${code}`);
  await expect(renzo.getByText("un posto in più")).toBeVisible();
  await expect(renzo.getByText("Patti del gruppo")).toHaveCount(0);
  await renzo.getByRole("button", { name: "Entra nella lega" }).click();
  await expect(renzo).toHaveURL(league);

  // Il modulo del local.
  await renzo.getByRole("link", { name: "Componi la squadra" }).click();
  await renzo.getByRole("link", { name: "Proponi il local" }).click();
  await renzo.getByLabel("Nome e cognome").fill(local);
  await renzo.getByLabel("Data di nascita").fill(`${year - 10}-01-01`);
  await renzo.getByRole("button", { name: "Proponi al gruppo" }).click();
  await expect(renzo.getByText("non ha ancora 18 anni")).toBeVisible();
  await expect(renzo.getByLabel("Nome e cognome")).toHaveValue(local);
  await expect(renzo.getByLabel("Data di nascita")).toBeFocused();
  await renzo.getByLabel("Data di nascita").fill(`${year - 70}-01-01`);
  await renzo.getByRole("button", { name: "Proponi al gruppo" }).click();
  await expect(renzo.getByText("70 anni, local, approvato da 0 su 1")).toBeVisible();
  await expect(renzo.getByRole("link", { name: "Proponi il local" })).toHaveCount(0);

  for (const { name } of [griso, ...others]) {
    await renzo.goto(`${league}/squadra/cerca?q=${encodeURIComponent(name)}`);
    await renzo.getByRole("button", { name: `Aggiungi ${name}` }).click();
    await expect(renzo.getByText("Già nella tua squadra")).toBeVisible();
  }
  await renzo.goto(`${league}/squadra`);
  await expect(renzo.getByText("3 di 3")).toBeVisible();
  await renzo.getByRole("button", { name: `Fai capitano ${griso.name}` }).click();
  await expect(renzo.getByText("Ti manca la morte maledetta")).toBeVisible();
  // Chi ha 40 anni o più non può esserlo.
  await expect(renzo.getByRole("button", { name: /^Fai morte maledetta/ })).toHaveCount(1);
  await renzo.getByRole("button", { name: `Fai morte maledetta ${griso.name}` }).click();
  await expect(renzo.getByText("Il tuo local aspetta che lo approvino tutti.")).toBeVisible();

  // Agnese risponde senza sapere di chi è, e può cambiare idea.
  await page.reload();
  const votes = page.locator("section", { has: page.getByRole("heading", { name: "Local da approvare" }) });
  await expect(votes).toContainText(local);
  await expect(votes).not.toContainText("Renzo");
  await votes.getByRole("button", { name: `Non approvo ${local}` }).click();
  await expect(votes).toContainText("Non hai approvato");
  await renzo.reload();
  await expect(renzo.getByText("Qualcuno non approva il tuo local.")).toBeVisible();
  await votes.getByRole("button", { name: `Approva ${local}` }).click();
  await expect(votes).toContainText("Hai approvato");
  await renzo.reload();
  await expect(renzo.getByText("È pronta.")).toBeVisible();

  // Il local di Agnese non lo approva nessuno.
  await page.goto(`${league}/squadra/local`);
  await page.getByLabel("Nome e cognome").fill("Tonio");
  await page.getByLabel("Data di nascita").fill("1960-01-01");
  await page.getByRole("button", { name: "Proponi al gruppo" }).click();
  await expect(page.getByText("approvato da 0 su 1")).toBeVisible();
  await page.goto(`${league}/avvia`);
  await expect(page.getByText("Un local che non hanno approvato tutti resta fuori.")).toBeVisible();
  await page.getByRole("button", { name: "Avvia adesso" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
  await page.goto(`${league}/squadre`);
  await expect(page.getByRole("link", { name: "Agnese (tu)" }).locator("..")).toContainText("Nessun nome");

  // 65 di base, più il 50%, per due.
  await wikidata({ id: griso.id, born: `${year - 35}-01-01`, died: today });
  await runDailyCheck(griso);
  await page.goto(league);
  await page.getByRole("button", { name: "Conferma", exact: true }).click();
  await expect(page.getByText("Morte maledetta, 50% in più")).toBeVisible();
  await expect(page.getByText("+32,5")).toBeVisible();
  await expect(page.getByText("+97,5")).toBeVisible();
  await expect(page.getByText("Renzo, +195")).toBeVisible();

  // Del local decide chi amministra, anche senza una fonte.
  await page.goto(`${league}/segnala`);
  await page.getByLabel("Chi è morto").selectOption({ label: others[0].name });
  await page.getByLabel("Giorno del decesso").fill(today);
  await page.getByRole("button", { name: "Segnala e conferma" }).click();
  await expect(page.getByText("Incolla l’indirizzo completo")).toBeVisible();
  await page.getByLabel("Chi è morto").selectOption({ label: local });
  await page.getByRole("button", { name: "Segnala e conferma" }).click();
  await expect(page.getByText("Renzo, +30")).toBeVisible();
  await expect(page.getByText("Confermato da Agnese.")).toBeVisible();
  await expect(page.getByText("Fonte")).toHaveCount(0);

  // A lega avviata la morte maledetta si può ancora togliere, il local no.
  await page.goto(`${league}/regole/cambia`);
  await expect(page.getByLabel("Local")).toHaveCount(0);
  await page.getByLabel("Morte maledetta").uncheck();
  await page.getByRole("button", { name: "Vedi come cambia la classifica" }).click();
  await expect(page.getByText("Adesso 1°, 225 punti")).toBeVisible();
  await page.getByLabel("Perché cambi").fill("Non la usiamo");
  await page.getByRole("button", { name: "Salva le regole" }).click();
  await expect(page.getByText("160", { exact: true })).toBeVisible();
  await page.goto(`${league}/storia`);
  await expect(page.getByText("Morte maledetta: prima 50% in più, sotto i 40 anni, adesso nessuno.")).toBeVisible();
});
