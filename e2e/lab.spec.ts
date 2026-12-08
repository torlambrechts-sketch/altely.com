import { test, expect } from "@playwright/test";

// Lab › Planner (experimental): one view for the whole strategy (docs/lab.md).
test.describe("Lab › Planner", () => {
  test("columns drill from pillars to tasks, and every view switches without a reload", async ({ page }) => {
    await page.goto("/northwind/lab/planner", { waitUntil: "networkidle" });
    const cols = page.getByTestId("lab-columns");
    await expect(cols.locator("section")).toHaveCount(4);
    await expect(cols.locator("section").first().getByRole("textbox").first()).toHaveValue("Win mid-market managed services");
    for (const v of ["Outline", "List", "Kanban", "Timeline", "Map", "Columns"]) {
      await page.getByRole("tab", { name: v }).click();
      await expect(page.getByRole("heading", { name: v, exact: true })).toBeVisible();
    }
    await page.screenshot({ path: "e2e/screenshots/lab-columns.png", fullPage: true });
  });

  test("starting with an initiative turns the columns into week, 90 and 180 day horizons", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=initiative", { waitUntil: "networkidle" });
    const h = page.getByTestId("lab-horizons");
    await expect(h.locator("[data-horizon]")).toHaveCount(4);
    await expect(h.locator('[data-horizon="week"]')).toContainText("Next week");
    await page.screenshot({ path: "e2e/screenshots/lab-horizons.png", fullPage: true });
  });

  test("compare two departments shows shared company objectives and the links between them", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=unit", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Filter/ }).click();
    await page.getByLabel("Compare with").selectOption({ label: "Security Operations" });
    await expect(page.getByTestId("lab-compare")).toContainText("Make MDR the default in every deal");
    await page.screenshot({ path: "e2e/screenshots/lab-compare.png", fullPage: true });
  });
});
