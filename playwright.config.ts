import { defineConfig, devices } from "@playwright/test";

// Il segreto è quello finto di supabase/seed.sql.
const local = {
  APP_URL: "http://localhost:3000",
  APP_SECRET: "segreto-finto-solo-per-le-prove-in-locale",
  WIKIDATA_API: "http://localhost:3002/w/api.php",
  BREVO_API: "http://localhost:3002/email",
  BREVO_API_KEY: "chiave-finta",
  EMAIL_FROM: "fantamorto@example.com",
};

// Serve Supabase in locale (npx supabase start) e la build pronta (npm run build).
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    locale: "it-IT",
    trace: "retain-on-failure",
    channel: process.env.E2E_CHANNEL,
  },
  projects: [
    { name: "giorno", use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 } } },
    {
      name: "notte",
      use: { ...devices["Pixel 7"], viewport: { width: 360, height: 740 }, colorScheme: "dark" },
    },
  ],
  webServer: [
    {
      command: "node e2e/fakes.mjs",
      url: "http://localhost:3002",
      reuseExistingServer: !process.env.CI,
    },
    {
      // I test entrano con il codice via email, che online è spento.
      command: "npm run start",
      url: "http://localhost:3000",
      env: { ...local, EMAIL_SIGN_IN: "1" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run start -- --port 3001",
      url: "http://localhost:3001",
      env: { ...local, EMAIL_SIGN_IN: "" },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
