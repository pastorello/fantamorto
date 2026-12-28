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
