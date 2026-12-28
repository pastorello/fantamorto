import { expect, test } from "@playwright/test";
import { newEmail, readCode, signIn } from "./helpers";

test("entra, sceglie un nome, lo cambia, esce e rientra", async ({ page }) => {
  const email = newEmail();
  await page.goto("/");
  await page.getByRole("link", { name: "Ho già un account" }).click();
  await signIn(page, email);

  await expect(page.getByRole("heading", { name: "Come ti chiami?" })).toBeVisible();
  await page.getByLabel("Il tuo nome").fill("R");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "da 2 a 30 caratteri" })).toBeVisible();
  await page.getByLabel("Il tuo nome").fill("Renzo");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page.getByRole("heading", { name: "Ciao, Renzo" })).toBeVisible();

  await page.getByRole("link", { name: "Il tuo profilo" }).click();
  await page.getByLabel("Nome visibile agli altri").fill("Renzo Tramaglino");
  await page.getByRole("button", { name: "Salva il nome" }).click();
  await expect(page.getByText("Nome salvato.")).toBeVisible();
  await page.getByRole("button", { name: "Esci" }).click();
  await expect(page.getByRole("link", { name: "Ho già un account" })).toBeVisible();

  await page.goto("/profilo");
  await expect(page).toHaveURL("/accedi?next=%2Fprofilo");
  await page.waitForTimeout(1_000); // Supabase locale accetta un codice al secondo.
  await signIn(page, email, 2);
  await expect(page).toHaveURL("/profilo");
  await expect(page.getByLabel("Nome visibile agli altri")).toHaveValue("Renzo Tramaglino");
});

test("dopo l'accesso e la scelta del nome torna alla pagina di partenza", async ({ page }) => {
  await page.goto("/profilo");
  await signIn(page, newEmail());
  await page.getByLabel("Il tuo nome").fill("Lucia");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page).toHaveURL("/profilo");
});

test("un codice sbagliato non fa entrare, uno nuovo sì", async ({ page }) => {
  const email = newEmail();
  await page.goto("/accedi");
  await page.getByLabel("La tua email").fill(email);
  await page.getByRole("button", { name: "Mandami il codice" }).click();
  const code = await readCode(email);
  await page.getByLabel("Codice di 6 cifre").fill(code === "000000" ? "000001" : "000000");
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByText("Il codice è sbagliato o scaduto")).toBeVisible();

  await page.waitForTimeout(1_000);
  await page.getByRole("button", { name: "Mandami un altro codice" }).click();
  await expect(page.getByText("Codice inviato.")).toBeVisible();
  await page.getByLabel("Codice di 6 cifre").fill(await readCode(email, 2));
  await page.getByRole("button", { name: "Entra" }).click();
  await expect(page.getByRole("heading", { name: "Come ti chiami?" })).toBeVisible();
});

test("un'email incompleta è spiegata e resta nel campo", async ({ page }) => {
  await page.goto("/accedi");
  await page.getByLabel("La tua email").fill("renzo@");
  await page.getByRole("button", { name: "Mandami il codice" }).click();
  await expect(page.getByText("Scrivi un indirizzo email completo")).toBeVisible();
  await expect(page.getByLabel("La tua email")).toHaveValue("renzo@");
  await expect(page.getByLabel("La tua email")).toHaveAttribute("aria-invalid", "true");
});

test("l'accesso non rimanda mai fuori dall'app", async ({ page }) => {
  await page.goto("/accedi?next=//altrove.example");
  await signIn(page, newEmail());
  await page.getByLabel("Il tuo nome").fill("Agnese");
  await page.getByRole("button", { name: "Continua" }).click();
  await expect(page).toHaveURL("/");
});

test("un ritorno da Google non valido riporta all'accesso", async ({ page }) => {
  await page.goto("/auth/callback?code=inventato");
  await expect(page).toHaveURL("/accedi?errore=google");
  await expect(page.getByText("L’accesso con Google non è riuscito")).toBeVisible();
});

test("la sessione non è leggibile dagli script", async ({ page, context }) => {
  await page.goto("/accedi");
  await signIn(page, newEmail());
  await expect(page.getByRole("heading", { name: "Come ti chiami?" })).toBeVisible();
  const session = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(session.length).toBeGreaterThan(0);
  expect(session.every((c) => c.httpOnly && c.secure)).toBe(true);
});

test("l'app ha nome e icona per la schermata del telefono", async ({ page, request }) => {
  await page.goto("/");
  const link = page.locator('link[rel="manifest"]');
  const manifest = await (await request.get((await link.getAttribute("href"))!)).json();
  expect(manifest.name).toBe("Fantamorto");
  const apple = (await page.locator('link[rel="apple-touch-icon"]').getAttribute("href"))!;
  const mark = (await page.locator("main img").first().getAttribute("src"))!;
  for (const src of [apple, mark, ...manifest.icons.map((icon: { src: string }) => icon.src)]) {
    const response = await request.get(src);
    expect(response.status(), src).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/");
  }
});

test("i titoli usano il carattere del design system", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /^titoli/);
});
