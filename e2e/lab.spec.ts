import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/parity/lab-planner-${name}.png`, fullPage: true });
const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text }).last();
const bar = (page: Page) => page.locator('[data-filterset="lab"]');
/** Pick a choice in one of the filter line's dropdown menus ("Unit: Company ▾"). */
const choose = async (page: Page, menu: string, label: string) => {
  await bar(page).locator(`[data-menu="${menu}"]`).click();
  await page.getByRole("menu").getByRole("menuitemradio").filter({ has: page.locator("b", { hasText: new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) }).click();
};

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
    await expect(cols.locator("section")).toHaveCount(5);
    await expect(cols.locator("section").first()).toContainText("Win mid-market managed services");
    // Read-only until Edit is switched on: no text fields, no + buttons.
    await expect(cols.getByRole("textbox")).toHaveCount(0);
    await expect(cols.getByRole("button", { name: /^\+ / })).toHaveCount(0);
    await bar(page).getByRole("switch", { name: "Edit" }).click();
    await expect(page).toHaveURL(/edit=1/);
    await expect(cols.getByRole("button", { name: "+ Objective" })).toBeVisible();
    await expect(page.getByTestId("lab-keys")).toBeVisible();
    await shot(page, "columns-edit");
    await bar(page).getByRole("switch", { name: "Edit" }).click();
    for (const v of ["Columns", "Outline", "Kanban", "Timeline", "Map"]) {
      await page.getByRole("tab", { name: v, exact: true }).click();
      await expect(page.getByRole("heading", { name: v, exact: true })).toBeVisible();
      await expect(bar(page).getByPlaceholder(/Search/)).toBeVisible();
      await expect(bar(page).getByRole("button", { name: /^Unit/ })).toBeVisible();
      // List and Kanban pick a Level instead of the Key results / Tasks switches.
      if (v === "Kanban") await expect(bar(page).getByRole("button", { name: /^Level/ })).toBeVisible();
      else { await expect(bar(page).getByText("Key results", { exact: true })).toBeVisible(); await expect(bar(page).getByText("Tasks", { exact: true })).toBeVisible(); }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1440);
      // The filter line stays one row inside its box.
      expect(await bar(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      await shot(page, v.toLowerCase());
    }
    expect(await page.evaluate(() => (window as unknown as { __kept?: number }).__kept)).toBe(1);
    await noSeriousA11y(page);
  });

  test("the Start-with menu in the first column (PV1); no overview bar or purpose tiles", async ({ page }) => {
    await page.goto("/northwind/lab/planner", { waitUntil: "networkidle" });
    await expect(page.locator("[data-purpose]")).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "List", exact: true })).toHaveCount(0);
    await page.getByTestId("lab-columns").getByRole("button", { name: "Start with" }).click();
    await page.locator('[data-start="unit"]').click();
    await expect(page.locator('[data-col="unit"]')).toContainText("Sales & Marketing");
    await page.locator('[data-card="Sales & Marketing"]').click();
    await page.locator('[data-card="Build a partner channel in DACH"]').click();
    const links = page.getByTestId("lab-links");
    for (const n of ["Grow managed-services revenue in DACH", "MDR in every renewal", "Sign 6 partners in Germany", "One service desk platform"]) await expect(links.locator(`[data-link-card="${n}"]`)).toBeVisible();
    await shot(page, "pv1");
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
    await page.goto("/northwind/lab/planner?start=initiative&edit=1", { waitUntil: "networkidle" });
    const h = page.getByTestId("lab-horizons");
    for (const [k, l] of [["overdue", "Overdue"], ["week", "Next week"], ["d90", "Next 90 days"], ["d180", "Next 180 days"], ["nodate", "Not scheduled"], ["done", "Done"]] as const) await expect(h.locator(`[data-horizon="${k}"]`)).toContainText(l);
    await expect(page.getByTestId("lab-who")).toBeVisible();
    await shot(page, "horizons");
    const card = h.locator('[data-horizon="week"] [data-key]').first();
    const key = await card.getAttribute("data-key");
    // Grab the card by its footer (the name is a text field) and drag it in steps, as a person would.
    await card.scrollIntoViewIfNeeded();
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
    await page.goto("/northwind/lab/planner?edit=1", { waitUntil: "networkidle" });
    const cols = page.getByTestId("lab-columns");
    // Click drills in; double-click renames.
    await cols.locator('[data-card="Grow managed-services revenue in DACH"]').getByText("Grow managed-services revenue in DACH", { exact: true }).dblclick();
    const name = cols.getByRole("textbox", { name: "Rename Grow managed-services revenue in DACH" });
    await name.fill("Grow managed-services revenue in DACH fast");
    await name.press("Enter");
    await toast(page, "revenue in DACH fast").getByRole("button", { name: "Undo" }).click();
    await expect(cols.locator('[data-card="Grow managed-services revenue in DACH"]')).toBeVisible();
    await cols.getByRole("combobox", { name: "Owner of Grow managed-services revenue in DACH" }).selectOption({ label: "Marta O." });
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
    // + opens a small composer in the column: name, owner, due; Enter saves.
    for (const k of ["Objective", "Key result", "Initiative", "Task"]) {
      await cols.getByRole("button", { name: `+ ${k}` }).first().click();
      const c = page.getByTestId("lab-composer");
      await c.getByRole("textbox", { name: /Name of the new/ }).fill(`Lab ${k}`);
      await c.getByRole("combobox", { name: "Owner" }).selectOption({ label: "Marta O." });
      await c.getByRole("textbox", { name: /Name of the new/ }).press("Enter");
      await expect(cols.locator(`[data-card="Lab ${k}"]`)).toBeVisible();
      await page.getByRole("button", { name: "Undo" }).last().click();
      // Wait for the undo to land before adding under the (re-selected) parent.
      await expect(cols.locator(`[data-card="Lab ${k}"]`)).toHaveCount(0);
    }
    await page.getByRole("tab", { name: "Outline", exact: true }).click();
    await page.getByRole("textbox", { name: /Due date of Grow managed-services/ }).first().fill("2027-04-30");
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
  });

  test("Kanban: dragging a card changes its status (an initiative asks for a reason)", async ({ page }) => {
    await page.goto("/northwind/lab/planner?view=kanban&level=task&edit=1", { waitUntil: "networkidle" });
    await page.locator('[data-column="to_do"] [draggable]').first().dragTo(page.locator('[data-column="done"]'), { targetPosition: { x: 60, y: 40 } });
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
    await page.goto("/northwind/lab/planner?view=kanban&level=initiative&edit=1", { waitUntil: "networkidle" });
    await page.locator('[data-column="in_progress"] [draggable]').first().dragTo(page.locator('[data-column="under_review"]'), { targetPosition: { x: 60, y: 40 } });
    const dlg = page.getByRole("dialog");
    await dlg.getByLabel(/Reason/).fill("Waiting for the partner terms");
    await dlg.getByRole("button", { name: "Save" }).click();
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
  });

  test("Timeline: dragging a bar moves its dates", async ({ page }) => {
    await page.goto("/northwind/lab/planner?view=timeline&edit=1", { waitUntil: "networkidle" });
    await page.locator("[data-bar]").nth(3).scrollIntoViewIfNeeded();
    const b = (await page.locator("[data-bar]").nth(3).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 5 });
    await page.mouse.up();
    await toast(page, "saved").getByRole("button", { name: "Undo" }).click();
  });

  test("Filter › Compare with shows two units side by side with shared company objectives and links", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=unit&unit=", { waitUntil: "networkidle" });
    await choose(page, "unit", "Sales & Marketing");
    await choose(page, "compare", "Security Operations");
    const c = page.getByTestId("lab-compare");
    await expect(c).toContainText("Make MDR the default in every deal");
    await expect(c).toContainText("Build a partner channel in DACH");
    await expect(c).toContainText("Depends on");
    await shot(page, "compare");
  });

  test("All units: every unit's objectives in the same columns, boxed and coloured by unit; add to any unit", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=objective", { waitUntil: "networkidle" });
    await expect(page.locator("[data-unit-box]")).toHaveCount(0);
    await bar(page).getByRole("switch", { name: "All units" }).click();
    await expect(page).toHaveURL(/all=1/);
    await expect(page.getByTestId("lab-legend")).toContainText("Sales & Marketing");
    for (const u of ["Northwind Group", "Sales & Marketing", "Security Operations"]) await expect(page.locator(`[data-col="objective"] [data-unit-box="${u}"]`)).toBeVisible();
    await expect(page.locator('[data-unit-box="Sales & Marketing"]')).toContainText("Build a partner channel in DACH");
    for (const v of ["Outline", "Kanban", "Map"]) { await page.getByRole("tab", { name: v, exact: true }).click(); await expect(page.getByRole("heading", { name: v, exact: true })).toBeVisible(); }
    await page.getByRole("tab", { name: "Columns", exact: true }).click();
    await shot(page, "all-units");
    await bar(page).getByRole("switch", { name: "Edit" }).click();
    await page.locator('[data-col="objective"]').getByRole("button", { name: "+ Objective" }).click();
    const c = page.getByTestId("lab-composer");
    await c.getByRole("combobox", { name: "Unit" }).selectOption({ label: "Finance" });
    await c.getByRole("textbox", { name: /Name of the new/ }).fill("Lab finance objective");
    await c.getByRole("textbox", { name: /Name of the new/ }).press("Enter");
    await expect(page.locator('[data-unit-box="Finance"]')).toContainText("Lab finance objective");
    await toast(page, "Lab finance objective").getByRole("button", { name: "Undo" }).click();
    await expect(page.getByText("Lab finance objective")).toHaveCount(0);
  });

  test("adding: Enter saves from any field, Esc cancels, and a new initiative is selected so + Task goes under it", async ({ page }) => {
    await page.goto("/northwind/lab/planner?edit=1", { waitUntil: "networkidle" });
    await page.locator('[data-card="Grow managed-services revenue in DACH"]').click();
    const c = page.getByTestId("lab-composer");
    // Esc from the name, and from the owner field, closes the form.
    await page.locator('[data-col="initiative"]').getByRole("button", { name: "+ Initiative" }).click();
    await expect(c).toContainText("under Grow managed-services revenue in DACH");
    await c.getByRole("textbox", { name: /Name of the new/ }).press("Escape");
    await expect(c).toHaveCount(0);
    // A new initiative, saved with Enter from the Owner field.
    await page.locator('[data-col="initiative"]').getByRole("button", { name: "+ Initiative" }).click();
    await c.getByRole("textbox", { name: /Name of the new/ }).fill("Lab partner kick-off");
    await c.getByRole("combobox", { name: "Owner" }).selectOption({ label: "Paul W." });
    await c.getByRole("combobox", { name: "Owner" }).press("Enter");
    await expect(c).toHaveCount(0);
    const ini = page.locator('[data-col="initiative"] [data-card="Lab partner kick-off"]');
    await expect(ini).toHaveClass(/bg-navy/);
    // + Task now adds under the new initiative, saved with the Save button.
    await page.locator('[data-col="task"]').getByRole("button", { name: "+ Task" }).click();
    await expect(c).toContainText("under Lab partner kick-off");
    await c.getByRole("textbox", { name: /Name of the new/ }).fill("Book the venue");
    await c.getByRole("button", { name: "Save" }).click();
    await expect(page.locator('[data-col="task"] [data-card="Book the venue"]')).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(page.locator('[data-col="task"] [data-card="Book the venue"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(ini).toHaveCount(0);
  });

  test("Heat map: rows pillars → objectives, objectives → initiatives, initiatives → tasks; columns and department filter; + adds in a cell", async ({ page }) => {
    await page.goto("/northwind/lab/planner?view=heatmap", { waitUntil: "networkidle" });
    const hm = page.getByTestId("lab-heatmap");
    for (const c of ["Company", "Sales & Marketing", "Security Operations", "Operations & Delivery", "Finance", "People & Culture"]) await expect(hm.locator(`[data-heat-col="${c}"]`)).toBeVisible();
    // All six columns fit in the box at 1440 px.
    const grid = hm.getByRole("table");
    expect(await grid.evaluate((el) => el.scrollWidth <= (el.parentElement as HTMLElement).clientWidth + 1)).toBe(true);
    const row = (n: string) => hm.locator(`[role="row"][data-name="${n}"]`);
    await expect(row("Win mid-market managed services")).toContainText("Build a partner channel in DACH");
    await expect(row("Win mid-market managed services")).toContainText("objectives");
    await shot(page, "heatmap");
    const line = bar(page);
    await choose(page, "hrows", "Objectives");
    await expect(row("Grow managed-services revenue in DACH")).toContainText("Germany 90-day plan");
    await choose(page, "hrows", "Initiatives");
    await expect(row("Partner program DACH")).toContainText("Draft partner agreement template");
    await expect(page).toHaveURL(/hrows=initiative/);
    await shot(page, "heatmap-initiatives");
    // Department filter: the company and that department only; with Units, its teams too.
    await choose(page, "hrows", "Pillars");
    await choose(page, "hcols", "Units and teams");
    await choose(page, "dept", "Sales & Marketing");
    await expect(hm.locator("[data-heat-col]")).toHaveText([/Company/, /Sales & Marketing/, /Northwind Germany GmbH/, /Partner channel/, /Growth DACH/, /Partner launch/]);
    // Edit on: + in an empty cell adds an objective for that pillar and unit.
    await choose(page, "hcols", "Departments");
    await choose(page, "dept", "Finance");
    await line.getByRole("switch", { name: "Edit" }).click();
    const cell = row("People who stay").getByRole("cell").last();
    await cell.getByRole("button", { name: "+ Objective" }).click();
    await expect(row("People who stay").getByRole("cell").last()).toContainText("New objective");
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(row("People who stay").getByRole("cell").last()).not.toContainText("New objective");
  });

  test("task planner: choose what the columns show; every task of the initiative has a column", async ({ page }) => {
    await page.goto("/northwind/lab/planner?start=initiative&edit=1", { waitUntil: "networkidle" });
    const h = page.getByTestId("lab-horizons");
    // Done is folded to a strip with its count; open it to see the cards.
    await expect(h.locator('[data-horizon="done"]')).toContainText("4");
    await h.getByRole("button", { name: /Show done tasks/ }).click();
    // Germany 90-day plan has 12 tasks, all of them in some column (done ones included).
    const total = () => h.locator("[data-horizon] [data-key]").count();
    await expect.poll(total).toBe(12);
    for (const [sc, cols] of [["weeks", ["thisWeek", "nextWeek", "weekAfter", "nodate", "done"]], ["days30", ["d30", "d60", "d90b", "nodate", "done"]], ["quarters", ["thisQuarter", "nextQuarter", "nodate", "done"]], ["status", ["to_do", "in_progress", "in_review", "blocked", "done"]]] as const) {
      await bar(page).locator('[data-menu="scale"]').click();
      await page.getByRole("menu").locator(`[data-choice="${sc}"]`).click();
      await expect(h).toHaveAttribute("data-scale", sc);
      for (const c of cols) await expect(h.locator(`[data-horizon="${c}"]`)).toBeVisible();
      await expect.poll(total).toBe(12);
    }
    await expect(page).toHaveURL(/scale=status/);
    await shot(page, "horizons-status");
    // Status: drag a to-do task to Done, then Undo.
    const card = h.locator('[data-horizon="to_do"] [data-key]').first();
    const key = await card.getAttribute("data-key");
    await card.scrollIntoViewIfNeeded();
    const a = (await card.boundingBox())!, to = (await h.locator('[data-horizon="done"]').boundingBox())!;
    await page.mouse.move(a.x + a.width - 6, a.y + a.height - 6);
    await page.mouse.down();
    await page.mouse.move(to.x + 40, to.y + 80, { steps: 10 });
    await page.mouse.up();
    await expect(h.locator(`[data-horizon="done"] [data-key="${key}"]`)).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(h.locator(`[data-horizon="to_do"] [data-key="${key}"]`)).toBeVisible();
  });

  test("Outline (List merged in): choose the starting point — pillars, departments, objectives, initiatives or tasks — with a Unit column", async ({ page }) => {
    await page.goto("/northwind/lab/planner?view=outline", { waitUntil: "networkidle" });
    for (const [st, first] of [["Pillar", "Win mid-market managed services"], ["Objective", "Grow managed-services revenue in DACH"], ["Initiative", "Germany 90-day plan"], ["Task", "Shortlist Hamburg partners"]] as const) {
      await choose(page, "start", st);
      await expect(page.getByRole("treegrid").or(page.getByRole("table")).first()).toContainText(first);
    }
    await expect(page.getByRole("columnheader", { name: "Unit" })).toBeVisible();
    // Expand / collapse all sits in the Name header, not on a row of its own.
    await choose(page, "start", "Pillar");
    await expect(page.getByRole("button", { name: "Branches" })).toHaveCount(0);
    const rows = page.locator("tbody tr");
    const all = await rows.count();
    await page.locator("[data-branches]").click();
    await expect(rows).toHaveCount(4);
    await page.locator("[data-branches]").click();
    await expect(rows).toHaveCount(all);
    expect(await bar(page).evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await shot(page, "outline-tasks");
  });

  test("drag with Edit off: nothing moves, a message offers Turn on Edit, and then the drag works", async ({ page }) => {
    const drag = async (src: import("@playwright/test").Locator, dst: import("@playwright/test").Locator) => {
      await src.scrollIntoViewIfNeeded();
      const a = (await src.boundingBox())!, t = (await dst.boundingBox())!;
      await page.mouse.move(a.x + 40, a.y + 14); await page.mouse.down(); await page.mouse.move(t.x + t.width / 2, t.y + 60, { steps: 12 }); await page.mouse.up();
    };
    // Task planner
    await page.goto("/northwind/lab/planner?start=initiative", { waitUntil: "networkidle" });
    const h = page.getByTestId("lab-horizons");
    const card = h.locator('[data-horizon="week"] [data-key]').first();
    const key = await card.getAttribute("data-key");
    await drag(card, h.locator('[data-horizon="d90"]'));
    const hint = page.getByTestId("lab-need-edit");
    await expect(hint).toBeVisible();
    await expect(h.locator(`[data-horizon="week"] [data-key="${key}"]`)).toBeVisible();
    await hint.getByRole("button", { name: "Turn on Edit" }).click();
    await expect(page).toHaveURL(/edit=1/);
    await drag(h.locator(`[data-key="${key}"]`), h.locator('[data-horizon="d90"]'));
    await expect(h.locator(`[data-horizon="d90"] [data-key="${key}"]`)).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(h.locator(`[data-horizon="week"] [data-key="${key}"]`)).toBeVisible();
    // Kanban and Timeline ask too.
    await page.goto("/northwind/lab/planner?view=kanban&level=task", { waitUntil: "networkidle" });
    await drag(page.locator('[data-column="to_do"] [draggable="true"]').first(), page.locator('[data-column="in_progress"]'));
    await expect(page.getByTestId("lab-need-edit")).toBeVisible();
    await page.goto("/northwind/lab/planner?view=timeline", { waitUntil: "networkidle" });
    await page.locator("[data-bar]").nth(3).scrollIntoViewIfNeeded();
    const b = (await page.locator("[data-bar]").nth(3).boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + 80, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
    await expect(page.getByTestId("lab-need-edit")).toBeVisible();
  });

  test("navy box: plan at a glance tiles open a level below and create under a parent, top three needs, loaded people, pillars; double size adds the full list", async ({ page }) => {
    await page.goto("/northwind/lab/planner", { waitUntil: "networkidle" });
    const box = page.getByTestId("lab-needs");
    for (const l of ["Pillars", "Objectives", "Key results", "Initiatives", "Tasks", "Milestones", "Needs you now", "Most loaded people", "Pillars"]) await expect(box).toContainText(l);
    // Compact: three items, no grouped list.
    await expect(box.locator("[data-need]")).toHaveCount(3);
    await expect(box.locator("[data-need-person]")).toHaveCount(0);
    expect((await page.locator('[data-box="lab-needs"]').boundingBox())!.height).toBeLessThan(420);
    await shot(page, "needs");
    // A top item's action clears it, Undo brings it back.
    const row = box.locator('[data-need^="overdue:"]').first();
    const key = await row.getAttribute("data-need");
    await row.getByRole("button", { name: "Move to next week" }).click();
    await expect(box.locator(`[data-need="${key}"]`)).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(box.locator(`[data-need="${key}"]`)).toHaveCount(1);
    // A tile shows its level in the view below.
    await box.getByRole("button", { name: "Show Tasks below" }).click();
    await expect(page).toHaveURL(/view=outline/);
    await expect(page).toHaveURL(/start=task/);
    // + opens a short form under the tiles; Create adds the task under the chosen initiative (toast with Undo); Esc closes.
    await box.getByRole("button", { name: "New task" }).click();
    const form = box.getByTestId("lab-glance-form");
    await form.getByLabel("Name").fill("Glance task");
    await form.getByRole("button", { name: "Create and add another" }).click();
    await expect(form.getByLabel("Name")).toHaveValue("");
    await expect(page.getByText("Glance task").first()).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(page.getByText("Glance task")).toHaveCount(0);
    await form.getByLabel("Name").press("Escape");
    await expect(form).toHaveCount(0);
    // Double size adds the full list grouped by person.
    await page.locator('[data-overview-controls="lab-needs"]').getByRole("button", { name: /^Double size/ }).click();
    await expect(box.locator("[data-need-person]").first()).toBeVisible();
    await page.locator('[data-overview-controls="lab-needs"]').getByRole("button", { name: "Normal size" }).click();
  });
});
