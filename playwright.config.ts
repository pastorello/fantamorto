import { defineConfig, devices } from "@playwright/test";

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
      // I test entrano con il codice via email, che online è spento.
      command: "npm run start",
      url: "http://localhost:3000",
      env: { EMAIL_SIGN_IN: "1" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run start -- --port 3001",
      url: "http://localhost:3001",
      env: { EMAIL_SIGN_IN: "" },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
