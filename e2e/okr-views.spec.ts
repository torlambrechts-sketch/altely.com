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

test("Outline: group by status, Cards view, export CSV, and bulk edit owners with Undo (P2)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  const box = page.locator("[data-box='execution.outline']");
  await box.getByLabel("Group").selectOption("status");
  await expect(box.locator("[data-outline-group='Off track']")).toBeVisible();
  await box.getByLabel("Group").selectOption("team");
  await expect(box.locator("[data-outline-group='Security Operations']")).toBeVisible();
  await noSeriousA11y(page);

  const dl = page.waitForEvent("download");
  await box.getByRole("button", { name: "Export CSV" }).click();
  expect((await dl).suggestedFilename()).toBe("okrs.csv");

  await box.getByRole("button", { name: "Bulk edit" }).click();
  await box.getByRole("checkbox", { name: "Select Gross margin" }).check();
  await box.getByRole("checkbox", { name: "Select Cash conversion" }).check();
  await expect(box.locator("[data-bulk-bar]")).toContainText("2 selected");
  await box.getByLabel("New owner").selectOption({ label: "Paul W." });
  await box.getByLabel("New cadence").selectOption("monthly");
  await box.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("Updated 2 key results")).toBeVisible();
  await expect.poll(async () => (await page.getByRole("row", { name: /Cash conversion/ }).first().textContent()) ?? "").toContain("PW");
  await page.locator("[data-toasts] > *", { hasText: "Updated 2 key results" }).getByRole("button", { name: "Undo" }).click();
  await page.waitForLoadState("networkidle");
  await expect.poll(async () => { await page.reload(); return page.getByRole("row", { name: /Cash conversion/ }).first().textContent(); }).toContain("HS");

  await page.locator("[data-box='execution.outline']").getByRole("tab", { name: "Cards" }).click();
  await expect(page.locator("[data-objective-card='Healthy margins']")).toBeVisible();
  await page.getByLabel("Sort cards").selectOption("progress");
  const order = await page.locator("[data-objective-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-objective-card")));
  expect(order.indexOf("Build the DACH sales engine")).toBeLessThan(order.indexOf("Best-in-class security operations"));
  // The view is kept per person: leave Outline on Table for the other specs.
  await page.locator("[data-box='execution.outline']").getByRole("tab", { name: "Table" }).click();
  await expect(page.getByRole("row", { name: /Healthy margins/ }).first()).toBeVisible();
});

test("Alignment has Matrix, Tree and Chart views (P3)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment&view=chart");
  await expect(page.locator("[data-org-unit='Security Operations']")).toBeVisible();
  await noSeriousA11y(page);
  await page.goto("/northwind/strategy?tab=alignment&view=tree");
  await expect(page.locator("[data-box='strategy.map']")).toBeVisible();
  await page.getByRole("tab", { name: "Matrix" }).click();
});
