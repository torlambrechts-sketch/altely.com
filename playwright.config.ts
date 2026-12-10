import { defineConfig } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 1000 },
    // No transitions mid-scan (axe would read in-between colours).
    reducedMotion: "reduce",
    trace: "off",
  },
  webServer: {
    command: `npm run start -- -p ${PORT}`,
    port: PORT,
    reuseExistingServer: true,
    timeout: 120_000,
    stdout: "pipe",
    stderr: "pipe",
    env: { TURSO_DATABASE_URL: "file:./e2e.db", EMAIL_OUTBOX: "./e2e-outbox.jsonl", BREVO_API_KEY: "", EMAIL_FROM: "", CRON_SECRET: "e2e-cron", SLACK_SIGNING_SECRET: "e2e-slack" },
  },
});
