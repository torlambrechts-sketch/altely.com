import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// The new, simpler app (docs/simple.md): its own shell, Home only (mockup WS01).
test.describe("Simple app › Home", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test("opens in its own shell, without the main app's menus", async ({ page }) => {
    await page.goto("/northwind/s", { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/s\/home/);
    const rail = page.getByRole("navigation", { name: "Northwind Group" });
    await expect(rail.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    for (const old of ["Map", "Lab", "Meetings", "Work", "Settings"]) await expect(rail.getByRole("link", { name: old })).toHaveCount(0);
  });

  test("answers four questions, lists every team and opens the worst key result in the drawer", async ({ page }) => {
    await page.goto("/northwind/s/home", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { name: "Home", level: 1 })).toBeVisible();
    for (const q of ["Are we on track?", "What needs me?", "What moved?", "What needs a look?"]) await expect(page.getByText(q)).toBeVisible();
    await expect(page.getByRole("table", { name: "Teams" }).getByText("Growth DACH")).toBeVisible();
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/simple-home.png", fullPage: true });
    await page.getByRole("button", { name: /Open the detail/ }).click();
    await expect(page.getByRole("complementary", { name: "Selected item" })).toBeVisible();
  });

  test("the main app does not show the simple app's menu", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await expect(page.locator('a[href*="/s/home"]')).toHaveCount(0);
  });
});
