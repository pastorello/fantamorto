import { expect, test } from "@playwright/test";
import { age, runDailyCheck, startedLeague, today, wikidata } from "./game";

test("dall'avvio al primo decesso confermato, con i punti giusti", async ({ page, browser }) => {
  const { league, renzo, rodrigo, tramaglino } = await startedLeague(page, browser);

  // Le squadre si vedono tutte e non si cambiano più.
  await renzo.goto(league);
  await renzo.getByRole("link", { name: "Squadre" }).click();
  await renzo.getByRole("link", { name: "Agnese" }).click();
  await expect(renzo.getByRole("listitem").filter({ hasText: rodrigo.name })).toContainText("Capitano, vale doppio");
  // Chi aveva la vecchia pagina aperta ritrova la sua squadra, bloccata.
  for (const old of ["squadra", "squadra/cerca?q=perpetua"]) {
    await renzo.goto(`${league}/${old}`);
    await expect(renzo).toHaveURL(new RegExp(`${league}/squadre/`));
    await expect(renzo.getByText(tramaglino.name)).toBeVisible();
    await expect(renzo.getByRole("button")).toHaveCount(0);
  }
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
  await card.getByLabel("Compleanno").check();
  await card.getByRole("button", { name: "Conferma" }).click();
  await expect(card.getByText("Scrivi il giorno del decesso.")).toBeVisible();
  // L'errore non cancella ciò che si è scelto e il fuoco resta sul bottone.
  await expect(card.getByLabel("Compleanno")).toBeChecked();
  await expect(card.getByRole("button", { name: "Conferma" })).toBeFocused();
  await card.getByLabel("Giorno del decesso").fill("2099-01-01");
  await card.getByRole("button", { name: "Conferma" }).click();
  await expect(card.getByText("Il giorno deve cadere tra l’avvio e la fine della lega")).toBeVisible();
  await card.getByLabel("Giorno del decesso").fill(today);
  await card.getByRole("button", { name: "Conferma" }).click();
  await expect(page.getByText(`Renzo, +${100 - age + 5}`)).toBeVisible();

  // Il giorno dopo la proposta respinta non torna.
  await runDailyCheck(nibbio);
  await page.goto(league);
  await expect(page.getByText("Decesso da confermare")).toHaveCount(0);
});

test("un giorno sbagliato non impedisce di respingere", async ({ page, browser }) => {
  const { league, borromeo } = await startedLeague(page, browser);
  await wikidata({ id: borromeo.id, died: today.slice(0, 4) });
  await runDailyCheck(borromeo);
  await page.goto(league);
  const card = page.getByRole("region", { name: borromeo.name });
  await card.getByLabel("Giorno del decesso").fill("2099-01-01");
  await card.getByRole("button", { name: "Non è vero" }).click();
  await expect(card).toHaveCount(0);
});

for (const job of ["decessi", "avvisi"]) {
  test(`il lavoro «${job}» parte solo con il segreto`, async ({ request }) => {
    expect((await request.post(`/api/lavori/${job}`)).status()).toBe(401);
    const wrong = await request.post(`/api/lavori/${job}`, { headers: { Authorization: "Bearer sbagliato" } });
    expect(wrong.status()).toBe(401);
    expect((await request.get(`/api/lavori/${job}`)).status()).toBe(405);
  });
}
