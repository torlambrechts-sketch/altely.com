import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const box = (page: Page) => page.locator('[data-box="plan"]');

// docs/parity/strategy-plan.md: open, orAdd, orMenu, fold, ost, view, ovf, cbx, cbx2, pvSide, new, expand, collapse; fidelity test 9 (Map).
test.describe.serial("parity · Strategy › Plan", () => {
  test("outline with ambition row, owner filter, key results and tasks switches, branches menu", async ({ page }) => {
    await page.goto("/northwind/strategy/plan", { waitUntil: "networkidle" });
    await expect(box(page).locator('[data-node="ambition"]')).toContainText("70 % recurring revenue share");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/strategy-plan.png", fullPage: true });
    const krRows = box(page).locator('tr[data-item^="key_result:"]');
    expect(await krRows.count()).toBeGreaterThan(10);
    await box(page).getByRole("switch", { name: /Key results/ }).click();
    await expect(krRows).toHaveCount(0);
    await box(page).getByRole("switch", { name: /Key results/ }).click();
    await box(page).getByRole("switch", { name: /Tasks/ }).click();
    await expect(box(page).locator('tr[data-item^="task:"]').first()).toBeVisible();
    await box(page).getByRole("switch", { name: /Tasks/ }).click();
    await box(page).getByRole("button", { name: "Branches" }).click();
    await page.getByRole("button", { name: "Collapse to pillars" }).click();
    await expect(box(page).locator('tr[data-item^="objective:"]')).toHaveCount(0);
    await box(page).getByRole("button", { name: "Branches" }).click();
    await page.getByRole("button", { name: "Expand all" }).click();
    await expect(box(page).locator('tr[data-item^="objective:"]').first()).toBeVisible();
    await box(page).getByRole("combobox", { name: /Owner/ }).selectOption({ label: "Ida L." });
    await expect(box(page).locator("tbody")).toContainText("Cut regretted attrition");
    await expect(box(page).locator("tbody")).not.toContainText("German revenue");
  });

  test("ost Map (fidelity 9): planner map with Drag to add; a card opens the drawer and dims the rest", async ({ page }) => {
    await page.goto("/northwind/strategy/plan", { waitUntil: "networkidle" });
    const views = box(page).getByRole("tablist", { name: "Plan view" });
    expect((await views.getByRole("tab").allInnerTexts()).map((x) => x.trim())).toEqual(["Outline", "List", "Kanban", "Timeline", "Columns", "Map", "Heat map"]);
    await views.getByRole("tab", { name: "Map", exact: true }).click();
    await expect(page.getByTestId("drag-to-add")).toContainText("+ Initiative");
    const card = page.locator('[data-map-node="Grow managed-services revenue in DACH"] > button').first();
    await card.click();
    await expect(page.getByRole("complementary", { name: "Selected item" }).getByRole("heading", { level: 2 })).toHaveText("Grow managed-services revenue in DACH");
    await expect(page.locator('[data-map-node="Make managed bundles the default offer"]')).toHaveClass(/opacity-40/);
    // "+ Initiative" under the selected objective adds a child to it.
    await page.getByTestId("map-add-ini").click({ force: true });
    await expect(page.getByRole("dialog")).toContainText("Add initiative");
  });
});
