import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Cycle wave 2 (OKR spec v18): AC53–AC56.

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("Overview is the Cycle's first section: stage, time left, on pace and scope change; a figure opens its list with who and when (AC53)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await page.getByRole("tab", { name: "Cycle", exact: true }).click();
  await expect(page).toHaveURL(/tab=overview/);
  const strip = page.locator("[data-summary-strip]");
  await expect(strip).toContainText("Active");
  await expect(strip).toContainText("Q2 FY27");
  await expect(strip).toContainText(/\d+ days left/);
  await expect(strip).toContainText(/\d+%/);
  await expect(strip.locator("[data-scope-figure='added']")).toHaveText("2 added");
  await expect(strip.locator("[data-scope-figure='retargeted']")).toHaveText("3 re-targeted");
  await expect(page.locator("[data-cycle-timeline] [data-today]")).toBeVisible();
  await noSeriousA11y(page);

  await strip.locator("[data-scope-figure='retargeted']").click();
  await expect(page).toHaveURL(/change=retargeted/);
  const scope = page.locator("[data-box='execution.overview.scope']");
  await expect(scope.getByRole("row", { name: /Hamburg partners signed/ })).toContainText("4 → 3");
  await expect(scope.getByRole("row", { name: /Hamburg partners signed/ })).toContainText("Paul W.");
  await expect(scope.getByRole("row", { name: /Onboarding on time/ })).toHaveCount(0);
  await expect(page.locator("[data-box='execution.overview.teams']").getByRole("row", { name: /Security Operations/ })).toBeVisible();
});

test("Planning lists every team, also those with no drafts, with counts; the deadline is in the header (AC54)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await expect(page.locator("[data-page-header]")).toContainText(/Planning closes in \d+ days/);
  const board = page.locator("[data-box='execution.planning']");
  await expect(board.locator("[data-team-column='Security Operations'] [data-plan-counts]")).toHaveText("0 draft · 0 in review · 1 approved");
  const teams = page.locator("[data-box='execution.planning.teams']");
  await expect(teams).toContainText("13 teams in scope · 10 not started");
  await expect(teams.getByRole("row", { name: /Finance/ }).first().locator("[data-set-state='none']")).toHaveText("Not started");
  await expect(teams.getByRole("row", { name: /Security Operations/ })).toContainText("Approved");
  await noSeriousA11y(page);
});

test("Close shows readiness per team to admins and leads of top-level units, not to team leads (AC55)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=close&period=");
  await be(page, /Tor L\./);
  await page.goto("/northwind/execution?tab=close&scope=all");
  const box = page.locator("[data-box='execution.close.readiness']");
  await expect(box).toContainText("Close readiness");
  await expect(box.getByRole("row", { name: /Security Operations/ }).locator("[data-retro]")).toBeVisible();
  await noSeriousA11y(page);
  await be(page, /Erik S\./);
  await page.goto("/northwind/execution?tab=close&scope=all");
  await expect(page.locator("[data-box='execution.close.readiness']")).toHaveCount(0);
});

test("an objective carried over twice shows its chain and is counted in Reports › Cycles (AC56)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await page.getByText("Automate tier-1 triage").first().click();
  const drawer = page.getByRole("complementary", { name: "Automate tier-1 triage" });
  await expect(drawer.locator("[data-carry-chain]")).toHaveText("Carried over 2 times: Q1 FY27 → Q2 FY27 → Q3 FY27");
  await page.goto("/northwind/reports?tab=cycles");
  await expect(page.getByRole("row", { name: /Q3 FY27/ }).locator("[data-report-carried]")).toHaveText("1");
});
