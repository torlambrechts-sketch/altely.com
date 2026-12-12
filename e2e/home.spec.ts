import { test, expect, type Page } from "@playwright/test";
import { drawerTab } from "./drawer";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/screens/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("Home: company, my team, me", () => {
  test("Company answers the four questions and opens a key result", async ({ page }) => {
    await page.goto("/northwind");
    await expect(page).toHaveURL(/\/northwind\/home/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Company");
    await expect(page.locator(".kicker").first()).toContainText("Tor L.");
    await expect(page.locator("[data-tile=on-track]")).toContainText("of 10 on track");
    await expect(page.locator("[data-tile]")).toHaveCount(4);
    await expect(page.getByText("Are we on track?")).toBeVisible();
    await expect(page.locator("[data-chart=week-bars] tbody tr")).toHaveCount(8);
    await expect(page.locator("[data-unit-line]", { hasText: "Security Operations" })).toBeVisible();
    await shot(page, "home-company");
    await noSeriousA11y(page);

    // The health legend filters the key result list.
    await page.locator("[data-chart=health-donut]").getByRole("link", { name: /Off track/ }).click();
    await expect(page).toHaveURL(/status=off_track/);
    const list = page.locator("[data-box=home-krs]");
    await expect(list.getByRole("row", { name: /German revenue/ })).toBeVisible();
    await expect(list.getByRole("row", { name: /Hiring plan filled/ })).toHaveCount(0);

    // A row opens the drawer with the check-in history; Escape closes it.
    await list.getByRole("row", { name: /German revenue/ }).click();
    const drawer = page.locator("aside[data-drawer]");
    await expect(drawer.getByRole("heading", { name: "German revenue" })).toBeVisible();
    await drawerTab(drawer, "checkins");
    await expect(drawer.locator("[data-history] li")).toHaveCount(8);
    await shot(page, "home-drawer");
    await noSeriousA11y(page);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  });

  test("Me lists my key results and what is due", async ({ page }) => {
    await page.goto("/northwind/home?tab=me");
    await expect(page.locator("[data-box='home.me.due']").getByRole("button", { name: "New logos in DACH" })).toBeVisible();
    await expect(page.locator("[data-box=home-me-krs]").getByRole("row", { name: /New logos in DACH/ })).toBeVisible();
    await shot(page, "home-me");
    await noSeriousA11y(page);
  });

  test("My team shows Paul's Germany team", async ({ page }) => {
    await page.goto("/northwind/home?tab=team");
    await page.getByRole("button", { name: /signed in as/i }).click();
    await page.getByRole("menuitem", { name: /Paul W\./ }).click();
    // AC70: My team is Paul's team page.
    await page.goto("/northwind/home?tab=team");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Germany GmbH");
    await expect(page.locator("[data-team-header]")).toContainText("Northwind Germany GmbH");
    await expect(page.getByText("Win our first German partners")).toBeVisible();
    await expect(page.locator("[data-box='home.team.okrs']")).toContainText("1 objective · 3 key results · 4 people");
    const tree = page.getByRole("treegrid", { name: "OKRs" });
    await expect(tree.getByRole("row", { name: /Win our first German partners/ })).toContainText("German revenue");
    await expect(tree.getByRole("row", { name: /Hamburg partners signed/ })).toBeVisible();
    // Fold the objective with the keyboard, then unfold it.
    await tree.getByRole("row", { name: /Win our first German partners/ }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tree.getByRole("row", { name: /Hamburg partners signed/ })).toHaveCount(0);
    await page.keyboard.press("ArrowRight");
    await expect(tree.getByRole("row", { name: /Hamburg partners signed/ })).toBeVisible();
    await expect(page.locator("[data-feed]").first()).toBeVisible();
    await shot(page, "home-team");
    await noSeriousA11y(page);
    // Group by members: Emma's key results sit under her row and open in the drawer.
    await page.locator("main").getByRole("tab", { name: "Members" }).click();
    const byPerson = page.getByRole("treegrid", { name: "Members" });
    await expect(byPerson.locator("tr[aria-level='1']", { hasText: "Emma B." })).toBeVisible();
    await byPerson.getByRole("row", { name: /Partner pipeline owner/ }).click();
    await expect(page.locator("aside[data-drawer]").getByRole("heading", { name: "Partner pipeline" })).toBeVisible();
    await shot(page, "home-team-members");
    await noSeriousA11y(page);
  });

  test("the weekly job re-seeds the demo, and only with the secret", async ({ page, request }) => {
    expect((await request.get("/api/cron/reseed-demo")).status()).toBe(401);
    const ok = await request.get("/api/cron/reseed-demo", { headers: { authorization: "Bearer e2e-cron" } });
    expect(ok.status()).toBe(200);
    await page.goto("/northwind/home");
    await expect(page.locator("[data-tile]")).toHaveCount(4);
  });
});
