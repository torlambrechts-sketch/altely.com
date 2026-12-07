import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/strategy-tree.md: stgo (opens the unit in the drawer), view, stx, wkv, cbx.
test("parity · Strategy tree: per-unit people, progress and status; collapse and expand; views", async ({ page }) => {
  await page.goto("/northwind/strategy/tree", { waitUntil: "networkidle" });
  await expect(page.getByTestId("overview-stats")).toContainText("5 departments · 6 teams · 1 company");
  const row = (name: string) => page.locator('[data-box="strategy-tree"] tbody tr', { hasText: name }).first();
  await expect(row("Growth DACH")).toContainText("37%");
  await expect(row("Partner channel")).toContainText("No key results");
  await expect(row("Sales & Marketing")).toContainText("1 not linked");
  await noSeriousA11y(page);
  await page.screenshot({ path: "e2e/screenshots/parity/strategy-tree.png", fullPage: true });
  const before = await page.locator('[data-box="strategy-tree"] tbody tr').count();
  await page.getByRole("button", { name: "Collapse Sales & Marketing" }).click();
  await expect(page.locator('[data-box="strategy-tree"] tbody tr')).toHaveCount(before - 3);
  await page.getByRole("button", { name: "Expand Sales & Marketing" }).click();
  await expect(page.locator('[data-box="strategy-tree"] tbody tr')).toHaveCount(before);
  await row("Growth DACH").click();
  await expect(page.getByRole("complementary", { name: "Selected item" }).getByRole("heading", { level: 2 })).toHaveText("Growth DACH");
  await page.keyboard.press("Escape");
  for (const v of ["Chart", "Matrix", "Cascade", "Tree"]) await page.locator('[data-box="strategy-tree"]').getByRole("tab", { name: v, exact: true }).click();
});
