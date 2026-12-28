// Ricava dal marchio le icone dell'app. Da rilanciare quando cambia il disegno: npm run icons
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const MARK = "src/components/illustrations/cornetto.svg";
const tokens = await readFile("src/styles/tokens.css", "utf8");
const viola = /--viola: (#[0-9A-F]{6})/i.exec(tokens)[1];

await copyFile(MARK, "src/app/icon.svg");
await mkdir("src/app/icons", { recursive: true });

// I telefoni ritagliano l'icona a modo loro: il disegno resta nell'80% centrale.
const svg = (await readFile(MARK, "utf8")).replace("<svg ", '<svg style="width:72%;height:72%" ');
const browser = await chromium.launch({ channel: process.env.E2E_CHANNEL });
for (const [size, path] of [
  [180, "src/app/apple-icon.png"],
  [192, "src/app/icons/192.png"],
  [512, "src/app/icons/512.png"],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(
    `<body style="margin:0;display:grid;place-items:center;height:100vh;background:${viola}">${svg}`,
  );
  await page.screenshot({ path });
}
await browser.close();
