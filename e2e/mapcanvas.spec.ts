import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const zoom = async (page: Page) => Number((await page.getByTestId("map-zoom").innerText()).replace("%", ""));

// docs/fidelity-plan-map.md acceptance tests 1–4 and 12, on Map › Plans.
test.describe.serial("map canvas", () => {
  test("1 · dotted canvas with the toolbar; the map fits the screen", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    const bar = page.getByRole("toolbar", { name: "Map controls" });
    for (const name of ["Zoom out", "Zoom in", "Fit to screen", "Actual size (100 %)", "Expand all", "Collapse all", "Full screen"]) await expect(bar.getByRole("button", { name })).toBeVisible();
    const vp = await page.getByRole("application").boundingBox();
    for (const card of await page.locator("[data-map-node]").all()) {
      const b = (await card.boundingBox())!;
      expect(b.x >= vp!.x - 1 && b.x + b.width <= vp!.x + vp!.width + 1).toBe(true);
    }
    await noSeriousA11y(page);
    await page.locator('[data-map="map-plans"]').screenshot({ path: "e2e/screenshots/map-plans.png" });
  });

  test("2 · + three times adds 10 % each; Fit brings the map back", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Fit to screen" }).click();
    const z0 = await zoom(page);
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Zoom in" }).click();
    expect(await zoom(page)).toBe(Math.min(200, Math.round(z0 / 10) * 10 + 30));
    await page.getByRole("button", { name: "Fit to screen" }).click();
    expect(await zoom(page)).toBe(z0);
  });

  test("3 · full screen fills the window; Esc returns to the page", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Full screen" }).click();
    const box = (await page.locator('[data-map="map-plans"]').boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(1430);
    await page.keyboard.press("Escape");
    expect((await page.locator('[data-map="map-plans"]').boundingBox())!.width).toBeLessThan(1300);
  });

  test("4 · Collapse all shows only the organisation; Expand all shows every unit", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    const all = await page.locator("[data-map-node]").count();
    expect(all).toBeGreaterThan(3);
    await page.getByRole("button", { name: "Collapse all" }).click();
    await expect(page.locator("[data-map-node]")).toHaveCount(1);
    await expect(page.locator('[data-map-node="Northwind Group"]')).toBeVisible();
    await page.getByRole("button", { name: "Expand all" }).click();
    await expect(page.locator("[data-map-node]")).toHaveCount(all);
  });

  test("12 · zoom and expanded levels are kept when you leave and come back", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Fit to screen" }).click();
    await page.getByRole("button", { name: "Zoom out" }).click();
    const z = await zoom(page);
    await page.getByRole("button", { name: /^Collapse Sales & Marketing/ }).click();
    const n = await page.locator("[data-map-node]").count();
    await page.waitForTimeout(800);
    await page.goto("/northwind/map/cascade", { waitUntil: "networkidle" });
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    expect(await zoom(page)).toBe(z);
    await expect(page.locator("[data-map-node]")).toHaveCount(n);
    await page.getByRole("button", { name: "Expand all" }).click();
  });

  test("a plan card opens in the side drawer, not a new page; the drawer links to the full plan", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    await page.locator('[data-map-node="Sales & Marketing"] > button').first().click();
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("Sales & Marketing");
    await expect(page).toHaveURL(/map\/plans\?.*open=unit/);
    await expect(drawer).toContainText("Objectives");
    await drawer.getByRole("link", { name: "Open the plan →" }).click();
    await expect(page).toHaveURL(/strategy\/plan\?unit=/);
  });

  test("a unit in the strategy tree opens in the drawer", async ({ page }) => {
    await page.goto("/northwind/strategy/tree", { waitUntil: "networkidle" });
    await page.locator("tbody tr", { hasText: "Sales & Marketing" }).first().click();
    await expect(page.getByRole("complementary", { name: "Selected item" }).getByRole("heading", { level: 2 })).toHaveText("Sales & Marketing");
    await expect(page).toHaveURL(/strategy\/tree\?.*open=unit/);
  });
});
