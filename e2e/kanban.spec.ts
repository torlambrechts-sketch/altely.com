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
  await page.getByRole("tab", { name: "Kanban" }).click();
  await expect(page).toHaveURL(/tab=kanban/);
  await expect(page).toHaveURL(/scope=all/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kanban");

  const col = (s: string) => page.locator(`[data-column=${s}]`);
  const card = "[data-card='Hamburg partners signed']";
  await expect(col("at_risk").locator(card)).toBeVisible();
  await noSeriousA11y(page);

  await col("at_risk").locator(card).click();
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawer.getByRole("button", { name: /Check in|check-in/ }).click();
  const form = drawer.locator("[data-checkin-form]");
  await form.getByLabel(/Value/).fill("2");
  await form.getByLabel("Status").selectOption("on_track");
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(col("on_track").locator(card)).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(col("at_risk").locator(card)).toBeVisible();
});
