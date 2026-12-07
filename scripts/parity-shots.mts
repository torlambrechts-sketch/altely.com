/**
 * Screenshots of the running app at the routes in docs/parity/pages.json, for side-by-side comparison
 * with reference/mockups/parity/<name>.png.
 * Usage: npm run dev (or start), then: npx tsx scripts/parity-shots.mts [name ...]
 * Env: BASE_URL (default http://localhost:3000), ORG (default northwind).
 */
import { chromium } from "@playwright/test";
import { readFileSync, mkdirSync } from "node:fs";

type Page = { route: string; name: string; label: string };
const pages: Page[] = JSON.parse(readFileSync("docs/parity/pages.json", "utf8"));
const only = process.argv.slice(2);
const base = process.env.BASE_URL ?? "http://localhost:3000";
const org = process.env.ORG ?? "northwind";

mkdirSync("parity-out", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
for (const p of pages.filter((x) => !only.length || only.includes(x.name))) {
  await page.goto(`${base}/${org}/${p.route}`, { waitUntil: "networkidle" });
  await page.screenshot({ path: `parity-out/${p.name}.png`, fullPage: true });
  console.log(`parity-out/${p.name}.png  ←→  reference/mockups/parity/${p.name}.png`);
}
await browser.close();
