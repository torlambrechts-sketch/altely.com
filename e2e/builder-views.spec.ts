import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const VIEWS = ["outliner", "columns", "storymap", "mindmap", "timeline", "sheet", "canvas", "xmatrix", "board", "guided", "cascade"];

// docs/parity/strategy-builder.md: the eleven builder views (artifact "Strategy plan", SB01–SB11).
test.describe("Strategy › Builder views", () => {
  test("Builder opens on the cascading sheet with the Plan filter bar; the cards list every view", async ({ page }) => {
    await page.goto("/northwind/strategy/builder", { waitUntil: "networkidle" });
    await expect(page.getByTestId("sb-cascade")).toBeVisible();
    const bar = page.locator('[data-filterset="builder-cascade"]');
    await expect(bar.getByRole("combobox", { name: /Owner/ })).toBeVisible();
    await bar.getByPlaceholder("Search the plan").fill("MDR");
    await expect(page.locator('[data-sheet="Make MDR the default in every deal"]')).toBeVisible();
    await expect(page.locator('[data-sheet="Cut regretted attrition"]')).toHaveCount(0);
    // Nothing spills out of the box at 1440 px.
    const box = await page.locator('[data-box="builder-cascade"]').boundingBox();
    const table = await page.getByRole("table", { name: "Cascading sheet" }).boundingBox();
    expect(table!.x + table!.width).toBeLessThanOrEqual(box!.x + box!.width + 1);
    await page.getByRole("link", { name: "All builder views" }).click();
    await expect(page).toHaveURL(/view=all/);
    for (const v of VIEWS) await expect(page.locator(`[data-card="${v}"]`)).toBeVisible();
    await expect(page.locator("[data-check]").first()).toBeVisible();
    await page.locator('[data-filterset="builder-all"]').getByPlaceholder("Search the builder views").fill("matrix");
    await expect(page.locator("[data-card]")).toHaveCount(1);
    await page.locator('[data-filterset="builder-all"]').getByPlaceholder("Search the builder views").fill("");
    await page.getByRole("link", { name: "Open Outliner" }).click();
    await expect(page).toHaveURL(/view=outliner/);
  });

  for (const v of VIEWS) {
    test(`${v} opens`, async ({ page }) => {
      await page.goto(`/northwind/strategy/builder?view=${v}`, { waitUntil: "networkidle" });
      await expect(page.getByTestId(`sb-${v}`)).toBeVisible();
      await noSeriousA11y(page);
      await page.screenshot({ path: `e2e/screenshots/parity/strategy-builder-${v}.png`, fullPage: true });
    });
  }

  test("Outliner: rename an objective in place, with Undo", async ({ page }) => {
    await page.goto("/northwind/strategy/builder?view=outliner", { waitUntil: "networkidle" });
    const name = page.getByRole("textbox", { name: "Name of Cut regretted attrition" });
    await name.fill("Cut regretted attrition in half");
    await name.press("Tab");
    const toast = page.getByRole("status").filter({ hasText: "Cut regretted attrition in half" });
    await expect(toast).toBeVisible();
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("textbox", { name: "Name of Cut regretted attrition" })).toHaveValue("Cut regretted attrition");
  });

  test("Sheet: type a key result target into the cell", async ({ page }) => {
    await page.goto("/northwind/strategy/builder?view=sheet", { waitUntil: "networkidle" });
    const cell = page.getByRole("textbox", { name: "Target of SOC customers" });
    await cell.fill("125");
    await cell.press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "SOC customers" })).toBeVisible();
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByRole("textbox", { name: "Target of SOC customers" })).toHaveValue("125");
    // Put the demo value back for later specs.
    await page.getByRole("textbox", { name: "Target of SOC customers" }).fill("120");
    await page.getByRole("textbox", { name: "Target of SOC customers" }).press("Enter");
    await expect(page.getByRole("status").filter({ hasText: "SOC customers" }).first()).toBeVisible();
  });

  test("X-matrix: link an initiative to a key result", async ({ page }) => {
    await page.goto("/northwind/strategy/builder?view=xmatrix", { waitUntil: "networkidle" });
    const cell = page.getByRole("button", { name: "Link Germany 90-day plan and German revenue" });
    await expect(cell).toHaveAttribute("aria-pressed", "false");
    await cell.click();
    await expect(cell).toHaveAttribute("aria-pressed", "true");
    await cell.click();
    await expect(cell).toHaveAttribute("aria-pressed", "false");
  });

  test("Planning board: add an idea to a pillar", async ({ page }) => {
    await page.goto("/northwind/strategy/builder?view=board", { waitUntil: "networkidle" });
    const lane = page.locator('[data-lane="People who stay"]');
    await lane.getByRole("button", { name: "+ Add idea" }).click();
    await expect(lane.locator('[data-column="idea"]')).toContainText("New objective");
    await page.getByRole("status").filter({ hasText: "New objective" }).getByRole("button", { name: "Undo" }).click();
    await expect(lane.locator('[data-column="idea"]')).not.toContainText("New objective");
  });

  test("Guided: add a key result with its checks", async ({ page }) => {
    await page.goto("/northwind/strategy/builder?view=guided", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Key results/ }).click();
    const f = page.getByTestId("new-kr");
    await f.getByLabel("What will be true").fill("Customers renewing");
    await f.getByLabel("Unit").fill("%");
    await f.getByLabel("Baseline").fill("70");
    await f.getByLabel("Target").fill("90");
    await expect(f.locator('[data-krcheck="target"]')).toHaveAttribute("data-ok", "true");
    await f.getByRole("button", { name: "Add key result" }).click();
    await expect(page.getByRole("textbox", { name: "Name of Customers renewing" })).toBeVisible();
    await page.getByRole("status").filter({ hasText: "Customers renewing" }).getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("textbox", { name: "Name of Customers renewing" })).toHaveCount(0);
  });
});
