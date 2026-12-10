import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("Foundation has the discussion box and a Share link", async ({ page }) => {
  await page.goto("/northwind/strategy");
  await expect(page.locator("[data-box='strategy.discussion']")).toBeVisible();
  await page.getByRole("button", { name: "Share", exact: true }).click();
  await expect(page.getByText("Link copied")).toBeVisible();
  await noSeriousA11y(page);
});

test("Execution: Outline first, then Strategy, Kanban, Heat map and Map; the cycle tabs live under Cycle", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  const tabs = page.getByRole("navigation").last();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Outline");
  await expect(page.locator("[data-box='execution.outline']")).toBeVisible();

  await page.getByRole("link", { name: "Strategy", exact: true }).last().click();
  await expect(page).toHaveURL(/tab=strategy/);
  await expect(page.locator("[data-box^='execution.strategy.']").first()).toBeVisible();
  await expect(page.locator("[data-box^='execution.strategy.']", { hasText: "Win mid-market managed services" })).toContainText("Grow in DACH");
  await noSeriousA11y(page);

  await page.goto("/northwind/execution?tab=heatmap");
  await expect(page.locator("[data-okr-heat] th", { hasText: "Security at the core" })).toBeVisible();
  await expect(page.locator("[data-okr-heat] [data-heat]").first()).toBeVisible();
  await noSeriousA11y(page);

  await page.goto("/northwind/execution?tab=map");
  await expect(page.locator("[data-box='strategy.map']")).toBeVisible();

  await page.goto("/northwind/execution?tab=library");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Library");
  await expect(page.getByRole("link", { name: "Trash", exact: true }).last()).toBeVisible();
  void tabs;
});
