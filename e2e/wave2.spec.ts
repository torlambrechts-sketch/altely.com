import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("wave 2", () => {
  test("plan views and progress roll-up", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Group · Strategic plan 2026–2029");
    await expect(page.getByText("42 %").first()).toBeVisible();
    await expect(page.getByTestId("plan-badge")).toHaveText("Live · v2");
    // Department objective nests under the company objective it supports.
    await expect(page.locator('tr:has-text("Make MDR the default in every deal")').first()).toContainText("+2 dept.");
    await expect(page.locator("tr", { hasText: "Train every seller on MDR" })).toBeVisible();
    await shot(page, "plan-outline");
    await noSeriousA11y(page);
    await page.getByRole("tablist", { name: "Plan view" }).getByRole("tab", { name: "List", exact: true }).click();
    await expect(page).toHaveURL(/view=list/);
    await shot(page, "plan-list");
    await page.getByRole("tablist", { name: "Plan view" }).getByRole("tab", { name: "Kanban", exact: true }).click();
    await expect(page.locator('[data-column="off_track"]')).toContainText("German revenue");
    await shot(page, "plan-kanban");
  });

  test("editing a plan item makes a draft; Publish makes it live", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.getByRole("button", { name: "Edit German revenue" }).click();
    await page.getByLabel("Current").fill("3.1");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("German revenue saved");
    await expect(page.getByTestId("plan-badge")).toHaveText("Draft v3 · 1 changes");
    await expect(page.locator("tr", { hasText: "German revenue" })).toContainText("3.1 €m");
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByTestId("plan-badge")).toHaveText("Live · v3");
  });

  test("discarding a draft restores the live plan", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.getByRole("button", { name: "Delete Cut regretted attrition" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByTestId("plan-badge")).toContainText("Draft v4");
    await page.getByRole("button", { name: "Discard draft" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Discard draft" }).click();
    await expect(page.getByTestId("plan-badge")).toHaveText("Live · v3");
    await expect(page.locator("tr", { hasText: "Cut regretted attrition" })).toBeVisible();
  });

  test("deleting a pillar with objectives asks where to move them", async ({ page }) => {
    await page.goto("/northwind/strategy/foundation?tab=pillars");
    await shot(page, "foundation-pillars");
    await page.getByRole("button", { name: "Delete People who stay" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("People who stay has 3 objectives");
    await dialog.getByRole("combobox").selectOption({ label: "Security at the core" });
    await dialog.getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("status")).toContainText("3 objectives moved");
    await expect(page.locator("tr", { hasText: "People who stay" })).toHaveCount(0);
    await expect(page.locator("tr", { hasText: "Security at the core" })).toContainText("11");

    await page.goto("/northwind/strategy/plan?view=list");
    await expect(page.locator("tr", { hasText: "Cut regretted attrition" })).toContainText("Security at the core");
  });

  test("foundation: edit a section per tab, logged in History", async ({ page }) => {
    await page.goto("/northwind/strategy/foundation");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Strategy 2026–2029");
    await expect(page.getByText("Version 3 · Approved")).toBeVisible();
    await shot(page, "foundation-overview");
    await noSeriousA11y(page);
    await page.getByRole("tab", { name: "Where to play" }).click();
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.getByRole("tab", { name: "How we win" })).toBeDisabled();
    await page.getByLabel("What it means 2").fill("Germany, the Netherlands, Sweden, the UK, France and Denmark");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Foundation saved");
    await expect(page.getByRole("cell", { name: /and Denmark/ })).toBeVisible();
    await shot(page, "foundation-wtp");
    await page.getByRole("tab", { name: "History" }).click();
    await expect(page.locator("li[data-event=edited]", { hasText: "and Denmark" }).first()).toContainText("Changed Foundation");
    await shot(page, "foundation-history");
  });
});
