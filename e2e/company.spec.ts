import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("PLAT-AC-40: Strategy › Company OKRs: company objectives by pillar, with support counts; rows open the drawer", async ({ page }) => {
  await page.goto("/northwind/strategy");
  await page.getByRole("tab", { name: "Company OKRs" }).click();
  await expect(page).toHaveURL(/tab=company/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Company OKRs");
  // Overview is the default view (OKR-AC-94); the outline lives in Rows.
  await page.locator("[data-view-switch]").getByRole("tab", { name: "Rows" }).click();
  // One box, a collapsible section per strategic priority (AC40).
  const box = page.locator("[data-box='strategy.company']");
  await expect(box.locator("[data-outline-group='Security at the core']")).toBeVisible();
  await expect(box.getByRole("row", { name: /Best-in-class security operations/ })).toContainText("Supported by 2 team objectives");
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await page.getByText("Median response time").first().click();
  await expect(page.getByRole("complementary", { name: "Median response time" })).toBeVisible();
});
