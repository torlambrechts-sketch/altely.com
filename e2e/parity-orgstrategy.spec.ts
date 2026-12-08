import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/strategy-organization.md and strategy-my-strategy.md.
test.describe.serial("parity · Organization and My strategy", () => {
  test("the old strategy tree link goes to Organization", async ({ page }) => {
    await page.goto("/northwind/strategy/tree");
    await expect(page).toHaveURL(/strategy\/organization/);
  });

  for (const v of ["matrix", "cards", "chart"]) {
    test(`Organization · ${v}`, async ({ page }) => {
      await page.goto(`/northwind/strategy/organization?view=${v}`, { waitUntil: "networkidle" });
      await expect(page.locator("main")).toContainText("Sales & Marketing");
      await expect(page.locator("main")).toContainText("Security Operations");
      await noSeriousA11y(page);
      await page.screenshot({ path: `e2e/screenshots/parity/strategy-organization-${v}.png`, fullPage: true });
    });
  }

  for (const v of ["alignment", "thread", "onepage"]) {
    test(`My strategy · ${v}`, async ({ page }) => {
      await page.goto(`/northwind/strategy/my-strategy?view=${v}`, { waitUntil: "networkidle" });
      await expect(page.getByTestId("my-strategy-head")).toContainText("company objectives supported");
      await expect(page.getByTestId(v)).toBeVisible();
      await noSeriousA11y(page);
      await page.screenshot({ path: `e2e/screenshots/parity/strategy-my-strategy-${v}.png`, fullPage: true });
    });
  }

  test("My strategy: the unit picker switches unit", async ({ page }) => {
    await page.goto("/northwind/strategy/my-strategy", { waitUntil: "networkidle" });
    await page.getByRole("combobox", { name: "Unit", exact: true }).selectOption({ label: "Finance" });
    await expect(page).toHaveURL(/unit=/);
    await expect(page.getByTestId("my-strategy-head")).toContainText("Finance");
  });
});
