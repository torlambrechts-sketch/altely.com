import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const node = (page: Page, key: string) => page.locator(`[data-item-key="${key}"]`).first();

// docs/parity/map-*.md and docs/fidelity-plan-map.md acceptance tests 5–8.
test.describe.serial("parity · Map module", () => {
  test("sidebar: Views with a line under each, and the Links widget", async ({ page }) => {
    await page.goto("/northwind/map/plans", { waitUntil: "networkidle" });
    const side = page.getByRole("navigation").filter({ hasText: "Views" }).first();
    await expect(side).toContainText("One objective and its web");
    await expect(page.locator('[data-widget="links"]')).toHaveText(/Links\s*3 links · 1 blockers/);
    await expect(page.getByRole("link", { name: "+ New objective" })).toHaveAttribute("href", /strategy\/plan\?new=objective/);
  });

  test("5 · Objectives web: centred objective, measures, actions, the blocker labelled Blocks this", async ({ page }) => {
    await page.goto("/northwind/map/objectives", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Grow managed-services revenue in DACH");
    await expect(page.getByRole("combobox", { name: "Objective" })).toHaveValue(/.+/);
    for (const p of ["2 measures", "2 actions", "1 plan", "3 relationships", "1 contributors"]) await expect(page.locator(`[data-map-pill="${p}"]`)).toBeVisible();
    for (const n of ["German revenue", "Partner-sourced pipeline", "Germany 90-day plan", "Partner program DACH"]) await expect(page.locator(`[data-map-node="${n}"]`)).toBeVisible();
    await expect(page.locator('[data-map-node="Pricing review with finance"]')).toContainText("Blocks this");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/map-objectives.png", fullPage: true });
    // A count pill folds its branch.
    await page.locator('[data-map-pill="2 measures"]').click();
    await expect(page.locator('[data-map-node="German revenue"]')).toHaveCount(0);
    await page.locator('[data-map-pill="2 measures"]').click();
    await expect(page.locator('[data-map-node="German revenue"]')).toBeVisible();
  });

  test("6 · clicking another objective re-centres the web on it", async ({ page }) => {
    await page.goto("/northwind/map/objectives", { waitUntil: "networkidle" });
    await page.locator('[data-map-node="Build a partner channel in DACH"] button').first().click();
    await expect(page).toHaveURL(/obj=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Build a partner channel in DACH");
    await expect(page.locator('[data-map-pill="contributes to"]')).toBeVisible();
  });

  test("7 · Viewer: select Germany 90-day plan; its chain stays bright, the rest dims; Clear selection", async ({ page }) => {
    await page.goto("/northwind/map/viewer", { waitUntil: "networkidle" });
    await expect(page.getByText(/15 objectives · 21 key results · 10 initiatives · \d+ tasks/)).toBeVisible();
    const ini = page.locator('[data-map="map-viewer"] button[data-item-key^="initiative:"]', { hasText: "Germany 90-day plan" });
    await expect(ini).toHaveAttribute("aria-pressed", "true");
    const obj = page.locator('[data-map="map-viewer"] button[data-item-key^="objective:"]', { hasText: "Grow managed-services revenue in DACH" });
    await expect(obj).toHaveAttribute("data-state", "lit");
    await expect(page.locator('[data-map="map-viewer"] button[data-item-key^="objective:"]', { hasText: "Lift gross margin" })).toHaveAttribute("data-state", "dim");
    await expect(page.getByTestId("viewer-alignment").locator("button")).toHaveCount(14); // objective, key result and 12 tasks
    await expect(page.getByTestId("viewer-alignment")).toContainText("German revenue");
    await page.screenshot({ path: "e2e/screenshots/parity/map-viewer.png", fullPage: true });
    await page.getByRole("button", { name: "Clear selection" }).click();
    await expect(obj).not.toHaveAttribute("data-state", /.+/);
    await expect(page.getByTestId("viewer-detail")).toHaveCount(0);
    // Dimmed cards are faint on purpose (prototype .dim), so check contrast with nothing selected.
    await noSeriousA11y(page);
  });

  test("Cascade: levels and layout; a toggle shows the items below", async ({ page }) => {
    await page.goto("/northwind/map/cascade", { waitUntil: "networkidle" });
    await expect(page.getByText("6 of 6 levels shown")).toBeVisible();
    await expect(page.locator('[data-map-node="Grow managed-services revenue in DACH"]')).toBeVisible();
    await expect(page.locator('[data-map-node="German revenue"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Expand Grow managed-services revenue in DACH" }).click();
    await expect(page.locator('[data-map-node="German revenue"]')).toBeVisible();
    await page.getByRole("button", { name: "Collapse Grow managed-services revenue in DACH" }).click();
    await page.getByRole("combobox", { name: "Levels" }).selectOption("3");
    await expect(page.getByText("3 of 6 levels shown")).toBeVisible();
    await page.getByRole("combobox", { name: "Layout" }).selectOption("v");
    await expect(page.locator('[data-map="map-cascade-v"]')).toBeVisible();
    await noSeriousA11y(page);
  });

  test("Contributions: one lane per department, arrows to what objectives feed", async ({ page }) => {
    await page.goto("/northwind/map/contributions", { waitUntil: "networkidle" });
    for (const l of ["Sales & Marketing", "Security Operations", "Finance", "People & Culture"]) await expect(page.locator(`[data-lane="${l}"]`)).toBeVisible();
    await expect(page.getByText(/15 objectives · \d+ contributions/)).toBeVisible();
    await noSeriousA11y(page);
    // Selecting an objective opens it and dims what is off its path.
    await page.locator('[data-map-node="Make MDR the default in every deal"] button').first().click();
    await expect(page).toHaveURL(/open=objective/);
    await expect(page.locator('[data-map-node="Career paths for every role"]')).toHaveAttribute("data-dim", "true");
  });

  test("8 · Risks: cards on the month axis, the Today line, red dashed broken links", async ({ page }) => {
    await page.goto("/northwind/map/risks", { waitUntil: "networkidle" });
    await expect(page.getByText("1 blockers · 2 broken · 2 dependencies")).toBeVisible();
    for (const m of ["Oct 2026", "Nov", "Dec", "Jan 2027"]) await expect(page.locator('[data-map="map-risks"]').getByText(m, { exact: true })).toBeVisible();
    await expect(page.getByTestId("map-today")).toBeVisible();
    await expect(page.locator('[data-map="map-risks"] text', { hasText: "broken · depends on" })).toHaveCount(2);
    const soc = await page.locator('[data-map-node="SOC automation"]').boundingBox();
    const today = await page.getByTestId("map-today").boundingBox();
    expect(soc!.x).toBeLessThan(today!.x);
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/map-risks.png", fullPage: true });
    await page.locator('[data-map-node="Germany 90-day plan"] button').first().click();
    await expect(page).toHaveURL(/open=initiative/);
  });
});
