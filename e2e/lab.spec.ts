import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/parity/lab-planner-${name}.png`, fullPage: true });
const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text }).last();
const bar = (page: Page) => page.locator('[data-filterset="lab"]');

// Lab › Planner (experimental): one view for the whole strategy (docs/lab.md; artifact PV1 and PV2).
test.describe("Lab › Planner", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test("Lab is in the main menu and Planner opens", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Lab" }).first().click();
    await expect(page).toHaveURL(/\/lab\/planner/);
    await expect(page.getByTestId("lab-columns")).toBeVisible();
  });

  test("every view switches without a reload and keeps search, Unit and the switches", async ({ page }) => {
    await page.goto("/northwind/lab/planner", { waitUntil: "networkidle" });
    await page.evaluate(() => ((window as unknown as { __kept: number }).__kept = 1));
    const cols = page.getByTestId("lab-columns");
    await expect(cols.locator("section")).toHaveCount(4);
    await expect(cols.locator("section").first().getByRole("textbox").first()).toHaveValue("Win mid-market managed services");
    for (const v of ["Columns", "Outline", "List", "Kanban", "Timeline", "Map"]) {
      await page.getByRole("tab", { name: v, exact: true }).click();
      await expect(page.getByRole("heading", { name: v, exact: true })).toBeVisible();
      await expect(bar(page).getByPlaceholder(/Search/)).toBeVisible();
      await expect(bar(page).getByRole("combobox", { name: /Unit/ })).toBeVisible();
      await expect(bar(page).getByText("Key results", { exact: true })).toBeVisible();
      await expect(bar(page).getByText("Tasks", { exact: true })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
      await shot(page, v.toLowerCase());
    }
    expect(await page.evaluate(() => (window as unknown as { __kept?: number }).__kept)).toBe(1);
    await noSeriousA11y(page);
  });

  test("start with pillars, departments, objectives and initiatives", async ({ page }) => {
    for (const [start, first] of [["pillar", "Win mid-market managed services"], ["unit", "Sales & Marketing"], ["objective", "Grow managed-services revenue in DACH"]] as const) {
      await page.goto(`/northwind/lab/planner?start=${start}`, { waitUntil: "networkidle" });
      // Names are inline-editable (inputs), so read both text and input values.
      const first_ = page.getByTestId("lab-columns").locator("section").first();
      await expect.poll(() => first_.evaluate((el) => el.textContent + [...el.querySelectorAll("input")].map((i) => i.value).join(" "))).toContain(first);
    }
    await page.goto("/northwind/lab/planner?start=unit", { waitUntil: "networkidle" });
    await expect(page.getByTestId("lab-links")).toBeVisible();
    await shot(page, "start-departments");
  });

  test("initiatives become week, 90 and 180 day horizons; dragging a task sets its due date", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=initiative", { waitUntil: "networkidle" });
    const h = page.getByTestId("lab-horizons");
    for (const [k, l] of [["week", "Next week"], ["d90", "Next 90 days"], ["d180", "Next 180 days"], ["later", "Not scheduled"]] as const) await expect(h.locator(`[data-horizon="${k}"]`)).toContainText(l);
    await expect(page.getByTestId("lab-who")).toBeVisible();
    await shot(page, "horizons");
    const card = h.locator('[data-horizon="week"] [data-key]').first();
    const key = await card.getAttribute("data-key");
    // Grab the card by its footer (the name is a text field) and drag it in steps, as a person would.
    const a = (await card.boundingBox())!, to = (await h.locator('[data-horizon="d180"]').boundingBox())!;
    await page.mouse.move(a.x + a.width - 6, a.y + a.height - 6);
    await page.mouse.down();
    await page.mouse.move(to.x + 40, to.y + 80, { steps: 10 });
    await page.mouse.up();
    await expect(h.locator(`[data-horizon="d180"] [data-key="${key}"]`)).toBeVisible();
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
    await expect(h.locator(`[data-horizon="week"] [data-key="${key}"]`)).toBeVisible();
  });

  test("inline edits show a toast with Undo: rename, owner, date, + at every level", async ({ page }) => {
    await page.goto("/northwind/lab/planner", { waitUntil: "networkidle" });
    const cols = page.getByTestId("lab-columns");
    const name = cols.getByRole("textbox", { name: "Rename Grow managed-services revenue in DACH" });
    await name.fill("Grow managed-services revenue in DACH fast");
    await name.press("Enter");
    await toast(page, "revenue in DACH fast").getByRole("button", { name: "Undo" }).click();
    await expect(cols.getByRole("textbox", { name: "Rename Grow managed-services revenue in DACH" })).toBeVisible();
    await cols.getByRole("combobox", { name: "Owner of Grow managed-services revenue in DACH" }).selectOption({ label: "Marta O." });
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
    for (const k of ["Objective", "Key result", "Initiative", "Task"]) {
      await cols.getByRole("button", { name: `+ ${k}` }).first().click();
      await toast(page, "added").getByRole("button", { name: "Undo" }).click();
    }
    await page.getByRole("tab", { name: "Outline", exact: true }).click();
    await page.getByRole("textbox", { name: /Due date of Grow managed-services/ }).first().fill("2027-04-30");
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
  });

  test("Kanban: dragging a card changes its status (an initiative asks for a reason)", async ({ page }) => {
    await page.goto("/northwind/lab/planner?view=kanban&level=task", { waitUntil: "networkidle" });
    await page.locator('[data-column="to_do"] [draggable]').first().dragTo(page.locator('[data-column="done"]'));
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
    await page.goto("/northwind/lab/planner?view=kanban&level=initiative", { waitUntil: "networkidle" });
    await page.locator('[data-column="in_progress"] [draggable]').first().dragTo(page.locator('[data-column="under_review"]'));
    const dlg = page.getByRole("dialog");
    await dlg.getByLabel(/Reason/).fill("Waiting for the partner terms");
    await dlg.getByRole("button", { name: "Save" }).click();
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
  });

  test("Timeline: dragging a bar moves its dates", async ({ page }) => {
    await page.goto("/northwind/lab/planner?view=timeline", { waitUntil: "networkidle" });
    const b = (await page.locator("[data-bar]").nth(3).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 5 });
    await page.mouse.up();
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
  });

  test("Filter › Compare with shows two units side by side with shared company objectives and links", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=unit&unit=", { waitUntil: "networkidle" });
    await bar(page).getByRole("combobox", { name: /Unit/ }).selectOption({ label: "Sales & Marketing" });
    await page.getByRole("button", { name: /Filter/ }).click();
    await page.getByLabel("Compare with").selectOption({ label: "Security Operations" });
    const c = page.getByTestId("lab-compare");
    await expect(c).toContainText("Make MDR the default in every deal");
    await expect(c).toContainText("Build a partner channel in DACH");
    await expect(c).toContainText("Depends on");
    await page.keyboard.press("Escape");
    await shot(page, "compare");
  });
});
