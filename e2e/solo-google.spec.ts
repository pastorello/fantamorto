import { expect, test } from "@playwright/test";

// La stessa app, con l'accesso via email spento come online.
test.use({ baseURL: "http://localhost:3001" });

test("con l'email spenta si entra solo con Google", async ({ page }) => {
  await page.goto("/accedi");
  await expect(page.getByRole("button", { name: "Continua con Google" })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByText("Oppure")).toHaveCount(0);
});

test("la pagina del codice via email riporta all'accesso", async ({ page }) => {
  await page.goto("/accedi/codice");
  await expect(page).toHaveURL("/accedi");
});
