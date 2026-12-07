import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// docs/heatmap.md acceptance tests, against the Northwind seed with TODAY = 1 Dec 2026 (orgs.settings.asOf).
const shot = (page: Page, name: string) => page.locator('[data-box="plan"]').screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const open = (page: Page) => page.goto("/northwind/strategy/plan?view=heatmap", { waitUntil: "networkidle" });
const ini = (page: Page, name: string) => page.locator(`[data-initiative="${name}"]`);
const iniCells = (page: Page, name: string) => ini(page, name).locator('[data-kind="item"] > [role="cell"]');
const task = (page: Page, name: string) => page.locator('[data-kind="task"]', { has: page.getByRole("button", { name, exact: true }) });

test.describe("Plan › Heat map", () => {
  test("1 · five department columns, 10 initiatives under 4 pillar headers, legend below", async ({ page }) => {
    await open(page);
    expect(await page.locator('[role="columnheader"][data-unit]').evaluateAll((els) => els.map((e) => e.getAttribute("data-unit")))).toEqual(["Sales & Marketing", "Security Operations", "Operations & Delivery", "Finance", "People & Culture"]);
    await expect(page.getByTestId("heat-count")).toHaveText("10 initiatives");
    await expect(page.locator("[data-pillar]")).toHaveCount(4);
    await expect(page.getByRole("list", { name: "Legend" })).toContainText("No part for this department");
    await noSeriousA11y(page);
    await shot(page, "heatmap-initiatives-and-tasks");
  });

  test("2 · Germany 90-day plan: open, owner cell in Off track colours, two departments striped", async ({ page }) => {
    await open(page);
    await expect(ini(page, "Germany 90-day plan")).toHaveAttribute("data-open", "true");
    const sales = iniCells(page, "Germany 90-day plan").nth(0).getByRole("button");
    await expect(sales).toContainText("Owner");
    expect(["late", "off_track"]).toContain(await sales.getAttribute("data-status"));
    for (const n of [1, 2]) await expect(iniCells(page, "Germany 90-day plan").nth(n).getByRole("img", { name: "No part" })).toBeVisible();
  });

  test("3 · Managed bundle pricing: closed, health Completed and 100 %", async ({ page }) => {
    await open(page);
    await expect(ini(page, "Managed bundle pricing")).toHaveAttribute("data-open", "false");
    const health = iniCells(page, "Managed bundle pricing").last();
    await expect(health).toContainText("Completed");
    await expect(health).toContainText("100 %");
  });

  test("4 · a late task says Late, days late, and is listed first under its initiative", async ({ page }) => {
    await open(page);
    const lateRow = page.locator('[data-kind="task"]', { has: page.locator('[data-status="late"]') }).first();
    await expect(lateRow.locator('[data-status="late"]').first()).toContainText("Late");
    await expect(lateRow.locator("[data-due]")).toHaveText(/\d+ days? late · was due/);
    const parent = page.locator("[data-initiative]", { has: lateRow });
    await expect(parent.locator('[data-kind="task"]').first()).toHaveAttribute("data-name", (await lateRow.getAttribute("data-name"))!);
  });

  test("5 · a task owned by someone in no department (Tor L.) is striped in every unit", async ({ page }) => {
    await open(page);
    const row = task(page, "Review Germany recovery plan with Paul");
    await expect(row.getByRole("img", { name: "No part" })).toHaveCount(5);
  });

  test("6 · Rows = Initiatives only: no task rows, no open/close arrows", async ({ page }) => {
    await open(page);
    await page.getByLabel("Rows").selectOption({ label: "Initiatives only" });
    await expect(page.locator('[data-kind="task"]')).toHaveCount(0);
    await expect(page.getByRole("table", { name: "Heat map" }).getByRole("button", { name: /^(Expand|Collapse) / })).toHaveCount(0);
    await shot(page, "heatmap-initiatives-only");
  });

  test("7 · Rows = Tasks only + Objective: only that objective's tasks, each naming its initiative", async ({ page }) => {
    await open(page);
    await page.getByLabel("Rows").selectOption({ label: "Tasks only" });
    await page.getByLabel("Objective").selectOption({ label: "Grow managed-services revenue in DACH" });
    await expect(page.locator('[data-kind="item"]')).toHaveCount(0);
    const rows = page.locator('[data-kind="task"]');
    expect(await rows.count()).toBeGreaterThan(0);
    for (const r of await rows.all()) await expect(r.locator('[role="rowheader"]')).toContainText(/Germany 90-day plan|Partner program DACH/);
    await noSeriousA11y(page);
    await shot(page, "heatmap-tasks-only");
  });

  test("8 · Rows = KPIs: 12 KPIs grouped by pillar, off track first; only the owner's unit is filled; value / target and change", async ({ page }) => {
    await open(page);
    await page.getByLabel("Rows").selectOption({ label: "KPIs" });
    await expect(page.getByTestId("heat-count")).toHaveText("12 KPIs");
    await expect(page.locator('[data-pillar="none"]')).toContainText("Not linked to a pillar");
    for (const g of await page.locator("[data-pillar]").all()) {
      const st = await g.locator('[data-kind="item"] [role="cell"]:last-child [data-status]').evaluateAll((els) => els.map((e) => e.getAttribute("data-status")));
      const order = ["off_track", "at_risk", "on_track"];
      expect(st.map((x) => order.indexOf(x!))).toEqual([...st.map((x) => order.indexOf(x!))].sort((a, b) => a - b));
    }
    const mttd = page.locator('[data-kind="item"][data-name="Mean time to detect"]');
    await expect(mttd.locator("[data-status]").filter({ hasText: "% of target" })).toHaveCount(1);
    await expect(mttd.locator('[role="cell"]').nth(1).getByRole("button")).toContainText("% of target");
    await expect(page.locator('[data-value="Monthly recurring revenue"]')).toHaveText("6.1 €m / 6.5 €m");
    await expect(page.locator('[data-change="Monthly recurring revenue"]')).toContainText("since last update");
    await noSeriousA11y(page);
    await shot(page, "heatmap-kpis");
  });

  test("9 · Rows = KPIs, Objective = o1: only KPIs linked to o1", async ({ page }) => {
    await open(page);
    await page.getByLabel("Rows").selectOption({ label: "KPIs" });
    await page.getByLabel("Objective").selectOption({ label: "Grow managed-services revenue in DACH" });
    expect(await page.locator('[data-kind="item"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-name")).sort())).toEqual(["DACH pipeline value", "Win rate DACH"]);
  });

  test("10 · search for Hanna: only rows where Hanna S. owns the item or a task under it", async ({ page }) => {
    await open(page);
    await page.getByPlaceholder("Search initiatives, tasks, KPIs and people").fill("Hanna");
    const names = await page.locator("[data-initiative]").evaluateAll((els) => els.map((e) => e.getAttribute("data-initiative")));
    expect(names.length).toBeGreaterThan(0);
    expect(names).not.toContain("Managed bundle pricing");
    for (const r of await page.locator('[data-kind="task"]').all()) await expect(r.locator('[role="rowheader"]')).toContainText("Hanna S.");
  });

  test("11 · clicking a department header switches the unit; the columns become its teams", async ({ page }) => {
    await open(page);
    await page.locator('[role="columnheader"][data-unit="Sales & Marketing"]').getByRole("button").click();
    await expect(page).toHaveURL(/unit=/);
    await expect(page.locator('[role="columnheader"][data-unit="Growth DACH"]')).toBeVisible();
    await expect(page.locator('[role="columnheader"][data-unit="Finance"]')).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Legend" })).toContainText("No part for this team");
  });

  test("12 · clicking a cell opens the initiative, task or KPI in the drawer", async ({ page }) => {
    await open(page);
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await iniCells(page, "Germany 90-day plan").nth(0).getByRole("button").click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("Germany 90-day plan");
    await task(page, "Pricing review with finance").locator('[role="cell"] button').first().click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("Pricing review with finance");
    await expect(drawer).toContainText("Germany 90-day plan");
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await page.getByLabel("Rows").selectOption({ label: "KPIs" });
    await page.locator('[data-kind="item"][data-name="Mean time to detect"] [role="cell"]').nth(1).getByRole("button").click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("Mean time to detect");
    await expect(drawer).toContainText("Samuel O.");
  });

  test("13 · marking a task done in its drawer recounts the heat map without a reload", async ({ page }) => {
    await open(page);
    const opsCell = iniCells(page, "Career framework v1").nth(2).getByRole("button");
    await expect(opsCell).toContainText("1 task");
    await expect(opsCell).not.toHaveAttribute("data-status", "completed");
    await page.evaluate(() => ((window as unknown as { __noReload: boolean }).__noReload = true));
    await task(page, "Manager calibration session").locator('[role="cell"] button').first().click();
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await drawer.getByRole("button", { name: "Mark done" }).click();
    await expect(drawer.getByRole("button", { name: "Mark done" })).toBeHidden();
    await expect(task(page, "Manager calibration session").locator('[data-status="completed"]')).toContainText("Done");
    await expect(opsCell).toHaveAttribute("data-status", "completed");
    await expect(opsCell).toContainText("all done");
    expect(await page.evaluate(() => (window as unknown as { __noReload?: boolean }).__noReload)).toBe(true);
    await shot(page, "heatmap-after-done");
  });

  test("14 · keyboard: Tab reaches the arrows and cells; Enter opens", async ({ page }) => {
    await open(page);
    const arrow = page.getByRole("button", { name: "Collapse Germany 90-day plan" });
    await arrow.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: /Germany 90-day plan · Sales & Marketing/ }).first()).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("complementary", { name: "Selected item" })).toBeVisible();
  });
});
