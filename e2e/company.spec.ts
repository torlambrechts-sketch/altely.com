import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Strategy › Company OKRs: company objectives by pillar, with support counts; rows open the drawer", async ({ page }) => {
  await page.goto("/northwind/strategy");
  await page.getByRole("tab", { name: "Company OKRs" }).click();
  await expect(page).toHaveURL(/tab=company/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Company OKRs");
  const box = page.locator("section").filter({ hasText: "Security at the core" }).first();
  await expect(box.getByText("Best-in-class security operations")).toBeVisible();
  await expect(box.getByText("Supported by 2 team objectives")).toBeVisible();
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
  await page.getByText("Median response time").first().click();
  await expect(page.getByRole("complementary", { name: "Median response time" })).toBeVisible();
});
