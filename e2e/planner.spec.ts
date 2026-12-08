import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);

// docs/parity/strategy-planner.md (artifact "Strategy planner · purpose views", PV1–PV5).
test.describe("Strategy › Planner", () => {
  for (const [name, q, id] of [["plan", "", "pl-columns"], ["execute", "purpose=execute", "pl-horizons"], ["align", "purpose=align", "pl-relations"], ["side", "purpose=align&start=department", "pl-sidebyside"], ["review", "purpose=review", "pl-review"]] as const) {
    test(`${name} opens and fits the page`, async ({ page }) => {
      await page.goto(`/northwind/strategy/planner?${q}`, { waitUntil: "networkidle" });
      await expect(page.getByTestId(id)).toBeVisible();
      await fits(page);
      await noSeriousA11y(page);
      await page.screenshot({ path: `e2e/screenshots/parity/strategy-planner-${name}.png`, fullPage: true });
    });
  }

  test("Plan: start with a pillar; the next columns follow the hierarchy", async ({ page }) => {
    await page.goto("/northwind/strategy/planner?start=pillar", { waitUntil: "networkidle" });
    await expect(page.locator('[data-col="pillar"]')).toContainText("Win mid-market managed services");
    await expect(page.locator('[data-col="objective"]')).toContainText("Grow managed-services revenue in DACH");
    await expect(page.locator('[data-col="task"]')).toBeVisible();
  });

  test("Align: relationships show the links of Build a partner channel in DACH; link and unlink with Undo", async ({ page }) => {
    await page.goto("/northwind/strategy/planner?purpose=align", { waitUntil: "networkidle" });
    const rel = page.getByTestId("pl-relations");
    await expect(rel).toContainText("Build a partner channel in DACH");
    for (const n of ["MDR in every renewal", "Sign 6 partners in Germany", "One service desk platform"]) await expect(rel.locator(`[data-link="${n}"]`)).toBeVisible();
    await rel.getByRole("button", { name: "Link a strategy" }).click();
    const dlg = page.getByRole("dialog");
    await dlg.getByLabel("To").selectOption({ label: "Finance · Price model for bundles" });
    await dlg.getByRole("button", { name: "Save" }).click();
    await expect(rel.locator('[data-link="Price model for bundles"]')).toBeVisible();
    await page.getByRole("status").filter({ hasText: "Price model for bundles" }).getByRole("button", { name: "Undo" }).click();
    await expect(rel.locator('[data-link="Price model for bundles"]')).toHaveCount(0);
  });

  test("Align: two departments side by side with their agreements", async ({ page }) => {
    await page.goto("/northwind/strategy/planner?purpose=align&start=department", { waitUntil: "networkidle" });
    const s = page.getByTestId("pl-sidebyside");
    await expect(s.getByRole("table", { name: "Agreements between the two" }).locator("tbody tr")).toHaveCount(3);
    await expect(s).toContainText("Make MDR the default in every deal");
  });

  test("Execute: an initiative's tasks fall into horizons", async ({ page }) => {
    await page.goto("/northwind/strategy/planner?purpose=execute", { waitUntil: "networkidle" });
    for (const h of ["week", "d90", "d180", "none"]) await expect(page.locator(`[data-hz="${h}"]`)).toBeVisible();
    await expect(page.getByRole("region", { name: "Who is doing it" })).toBeVisible();
  });

  test("Review: change a status and write a decision, saved as a check-in", async ({ page }) => {
    await page.goto("/northwind/strategy/planner?purpose=review", { waitUntil: "networkidle" });
    const d = page.getByRole("textbox", { name: "Decision for Keep our best sellers" });
    await d.fill("Keep — on plan");
    await d.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "Keep our best sellers" })).toBeVisible();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("textbox", { name: "Decision for Keep our best sellers" })).toHaveValue("Keep — on plan");
    await page.getByRole("tab", { name: /Execute columns/ }).click();
    await expect(page.getByRole("columnheader", { name: "Next task" })).toBeVisible();
  });
});
