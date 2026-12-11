import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("Kanban: key results by status, scope kept, a check-in moves the card and Undo moves it back", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: /Paul W\./ }).click();
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Kanban" }).click();
  await expect(page).toHaveURL(/view=kanban/);
  await expect(page).toHaveURL(/scope=all/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Execution");

  const col = (s: string) => page.locator(`[data-column=${s}]`);
  // Its last check-in is from last week and it is more than 25 points behind expected, so it reads Off track (AC7).
  const card = "[data-card='Hamburg partners signed']";
  await expect(col("off_track").locator(card)).toBeVisible();
  await noSeriousA11y(page);

  await col("off_track").locator(card).click();
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawer.getByRole("button", { name: /Check in|check-in/ }).click();
  const form = drawer.locator("[data-checkin-form]");
  await form.getByLabel(/Value/).fill("3");
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(col("on_track").locator(card)).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(col("off_track").locator(card)).toBeVisible();
  // The view is kept per person: leave Execution on Table for the other specs.
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Table" }).click();
  await expect(page).not.toHaveURL(/view=/);
});
