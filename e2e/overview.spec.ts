import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/fidelity-plan-map.md §4 and acceptance tests 10–11.
test.describe.serial("Plan overview box", () => {
  test("three charts with a header summary; clicking a pillar filters the plan", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await expect(page.getByTestId("overview-summary")).toHaveText(/\d+ % plan delivered · week \d+ of 13/);
    const box = page.locator('[data-box="plov"]');
    await expect(box.getByRole("img", { name: "Check-ins per week" })).toBeVisible();
    await expect(box.getByRole("img", { name: "Plan delivered" })).toBeVisible();
    await expect(box.getByTestId("pace-footer")).toHaveText(/points behind pace|On or ahead of pace/);
    const pillar = box.locator("[data-pick]").first();
    await pillar.click();
    await expect(page).toHaveURL(/pillar=/);
    await expect(pillar).toHaveAttribute("aria-pressed", "true");
    await noSeriousA11y(page);
    await box.screenshot({ path: "e2e/screenshots/plan-overview.png" });
  });

  test("10 · double size adds the second row and survives a reload", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.getByRole("button", { name: /^Double size/ }).click();
    const box = page.locator('[data-box="plov"]');
    await expect(box).toHaveAttribute("data-size", "double");
    await expect(box).toContainText("Key numbers");
    await expect(box).toContainText("Urgent tasks · next 7 days");
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.locator('[data-box="plov"]')).toHaveAttribute("data-size", "double");
    await noSeriousA11y(page);
    await page.locator('[data-box="plov"]').screenshot({ path: "e2e/screenshots/plan-overview-double.png" });
    await page.getByRole("button", { name: "Normal size" }).click();
    await expect(page.locator('[data-box="plov"]')).toHaveAttribute("data-size", "normal");
  });

  test("11 · collapse leaves the header summary and survives a reload", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.getByRole("button", { name: "Hide overview" }).click();
    await expect(page.locator('[data-box="plov"]')).toHaveCount(0);
    await expect(page.getByTestId("overview-summary")).toBeVisible();
    await page.waitForTimeout(500);
    await page.reload();
    await expect(page.locator('[data-box="plov"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Show overview" }).click();
    await expect(page.locator('[data-box="plov"]')).toBeVisible();
  });
});
