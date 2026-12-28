import { expect, test } from "@playwright/test";
import { age, runDailyCheck, runJob, startedLeague, today, wikidata } from "./game";

type Email = { subject: string; textContent: string };

async function emailsTo(address: string): Promise<Email[]> {
  await runJob("avvisi");
  return (await fetch(`http://localhost:3002/email?a=${encodeURIComponent(address)}`)).json();
}

test("una correzione dà la classifica dell'anteprima, e tutti sanno cosa è cambiato", async ({ page, browser }) => {
  const { league, renzo, renzoEmail, rodrigo } = await startedLeague(page, browser);
  await wikidata({ id: rodrigo.id, died: today });
  await runDailyCheck(rodrigo);
  await page.goto(league);
  await page.getByRole("button", { name: "Conferma" }).click();
  const base = 100 - age;
  await expect(page.getByText(`Agnese, +${base * 2}`)).toBeVisible();

  // Le regole: prima l'anteprima, poi il motivo.
  await page.goto(`${league}/regole`);
  await page.getByRole("link", { name: "Cambia le regole" }).click();
  await expect(page.getByLabel("Nomi per squadra, da 3 a 20")).toHaveCount(0);
  await page.getByRole("radio", { name: "Punti fissi" }).check();
  await page.getByLabel("Quanti punti fissi").fill("50");
  await expect(page.getByRole("button", { name: "Salva le regole" })).toHaveCount(0);
  await page.getByRole("button", { name: "Vedi come cambia la classifica" }).click();
  const agnese = page.getByRole("listitem").filter({ hasText: "Agnese" });
  await expect(agnese).toContainText(`Adesso 1°, ${base * 2} punti`);
  await expect(agnese.getByLabel("100 punti")).toBeVisible();

  // Una regola toccata dopo l'anteprima chiede un'anteprima nuova.
  await page.getByLabel("Quanti punti fissi").fill("30");
  await expect(page.getByRole("button", { name: "Salva le regole" })).toHaveCount(0);
  await page.getByRole("button", { name: "Vedi come cambia la classifica" }).click();
  await expect(agnese.getByLabel("60 punti")).toBeVisible();
  await page.getByRole("button", { name: "Salva le regole" }).click();
  await expect(page.getByText("Scrivi il motivo, da 2 a 200 caratteri.")).toBeVisible();
  await page.getByLabel("Perché cambi").fill("Avevamo deciso 30 punti");
  await page.getByRole("button", { name: "Salva le regole" }).click();

  await expect(page).toHaveURL(league);
  await renzo.goto(league);
  await expect(renzo.getByRole("listitem").nth(0).getByLabel("60 punti")).toBeVisible();
  await expect(renzo.getByRole("listitem").nth(1).getByLabel("30 punti")).toBeVisible();
  await renzo.goto(`${league}/regole/cambia`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();
  await renzo.goto(`${league}/regole`);
  await renzo.getByRole("link", { name: "Storia della lega" }).click();
  const change = renzo.getByRole("listitem").filter({ hasText: "Agnese ha cambiato le regole." });
  await expect(change).toContainText("Punti di ogni decesso: prima 100 meno l’età, adesso 30 fissi.");
  await expect(change).toContainText("Motivo: Avevamo deciso 30 punti");

  const emails = await emailsTo(renzoEmail);
  const rules = emails.find(({ subject }) => subject === "Quelli di Olate: cambiano le regole");
  expect(rules?.textContent).toContain("prima 100 meno l’età, adesso 30 fissi");
  expect(rules?.textContent).toContain("Motivo: Avevamo deciso 30 punti");
});

test("bonus aggiunto dopo, conferma annullata, avvisi spenti", async ({ page, browser }) => {
  const { league, renzo, agneseEmail, renzoEmail, rodrigo } = await startedLeague(page, browser);
  await wikidata({ id: rodrigo.id, died: today });
  await runDailyCheck(rodrigo);
  expect((await emailsTo(agneseEmail)).map(({ subject }) => subject)).toEqual([
    `Decesso da confermare: ${rodrigo.name}`,
  ]);
  expect(await emailsTo(renzoEmail)).toEqual([]);

  await page.goto(league);
  await page.getByRole("button", { name: "Conferma" }).click();
  const base = 100 - age;
  await expect(page.getByText(`Agnese, +${base * 2}`)).toBeVisible();
  await page.getByRole("link", { name: "Correggi" }).click();
  await page.getByRole("button", { name: "Salva i bonus" }).click();
  await expect(page.getByText("Non hai cambiato niente.")).toBeVisible();
  await page.getByLabel("Compleanno").check();
  await page.getByRole("button", { name: "Salva i bonus" }).click();
  await expect(page.getByText(`Agnese, +${base * 2 + 5}`)).toBeVisible();
  const death = page.url();
  await renzo.goto(death);
  await expect(renzo.getByRole("link", { name: "Correggi" })).toHaveCount(0);
  await renzo.goto(`${death}/correggi`);
  await expect(renzo.getByText("Questa pagina è passata a miglior vita")).toBeVisible();
  expect(await emailsTo(renzoEmail)).toHaveLength(2);

  // Renzo spegne gli avvisi: l'annullamento lo legge solo nell'app.
  await renzo.goto("/profilo");
  await renzo.getByRole("button", { name: "Spegni gli avvisi" }).click();
  await expect(renzo.getByText("Gli avvisi sono spenti.")).toBeVisible();

  await page.goto(`${death}/correggi`);
  await page.getByLabel("Motivo").fill("x");
  await page.getByRole("button", { name: "Annulla la conferma" }).click();
  await expect(page.getByText("Scrivi il motivo, da 2 a 200 caratteri.")).toBeVisible();
  await page.getByLabel("Motivo").fill("Era un omonimo");
  await page.getByRole("button", { name: "Annulla la conferma" }).click();
  await expect(page.getByText("Sono ancora tutti vivi")).toBeVisible();
  await renzo.goto(`${league}/storia`);
  await expect(renzo.getByRole("listitem").nth(0)).toContainText(
    `Agnese ha annullato la conferma del decesso di ${rodrigo.name}.`,
  );
  await expect(renzo.getByRole("listitem").nth(0)).toContainText("Motivo: Era un omonimo");
  expect(await emailsTo(renzoEmail)).toHaveLength(2);
});
