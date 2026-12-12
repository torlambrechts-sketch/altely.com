import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { sql } from "./db";

// Slice 69 (F22): Strategy › Company OKRs views — Overview, Rows, Cards, Columns, Map.
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const undo = (page: Page, text: string | RegExp) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();
const id = async (table: string, title: string) => (await sql<{ id: string }>(`select id from ${table} where title = ? order by created_at desc limit 1`, [title]))[0]!.id;
const URL = "/northwind/strategy?tab=company";
const tab = (page: Page, name: string) => page.locator("[data-view-switch]").getByRole("tab", { name, exact: true });

// Each test starts from the page defaults: Tor's view, Show, Display and map choices on this page are cleared.
const clear = () => sql("delete from user_prefs where person_id = (select id from people where name = 'Tor L.') and (key like '%strategy.company%' or key like 'map:%' or key like 'open:strategy.company%')");
test.beforeEach(clear);
test.afterAll(clear);

test("OKR-AC-94: Company OKRs opens in Overview first, then in the last view; a link opens its view, Show, Display and Columns path", async ({ page }) => {
  await page.goto(URL);
  await expect(tab(page, "Overview")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-company-overview]")).toBeVisible();
  await tab(page, "Cards").click();
  await expect(page).toHaveURL(/view=cards/);
  await page.waitForLoadState("networkidle");
  await page.goto(URL);
  await expect(tab(page, "Cards")).toHaveAttribute("aria-selected", "true");
  // A shared link: Rows with every level, no grouping and objectives closed.
  await page.goto(`${URL}&view=rows&show=objectives,krs,initiatives,tasks&group=none&expand=objectives`);
  await expect(tab(page, "Rows")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-show-levels]")).toContainText("All levels");
  const box = page.locator("[data-box='strategy.company']");
  await expect(box.locator("[data-outline-group]")).toHaveCount(0);
  await expect(box.getByRole("row", { name: /Best-in-class security operations/ })).toHaveAttribute("aria-expanded", "false");
  // The Columns path.
  const [obj, kr] = [await id("objectives", "Best-in-class security operations"), await id("key_results", "Alerts handled automatically")];
  await page.goto(`${URL}&view=columns&path=${obj}.${kr}`);
  await expect(page.locator("[data-column] [aria-selected=true]", { hasText: "Best-in-class security operations" })).toBeVisible();
  await expect(page.locator("[data-column] [aria-selected=true]", { hasText: "Alerts handled automatically" })).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-95: selecting a key result in Overview shows why it reads that way and its initiatives; Quick view opens its side window", async ({ page }) => {
  await page.goto(URL);
  await page.locator("[data-overview-kr='Partner-sourced pipeline']").click();
  const why = page.locator("[data-why-panel]");
  await expect(page.locator("[data-box='strategy.company.why'] h2")).toHaveText("Partner-sourced pipeline");
  await expect(why.locator("[data-why='now']")).toContainText("€1.7m");
  await expect(why.locator("[data-why='expected']")).toContainText("% of the way");
  await expect(why.locator("[data-why='against']")).toContainText(/[−+±]\d+ pts vs expected/);
  await expect(why.locator("[data-why='confidence']")).toContainText(/\d/);
  await expect(why.locator("[data-why='note']")).toContainText("Why it reads this way");
  await expect(why.locator("[data-why='weeks'] svg").first()).toBeVisible();
  // Objectives sit against the expected line.
  await expect(page.locator("[data-overview-objective='Grow in DACH'] [data-expected-mark]")).toHaveCount(1);
  // A key result with initiatives lists them under its row.
  await page.locator("[data-overview-objective='Best-in-class security operations']").getByRole("button", { name: "Expand" }).click();
  await page.locator("[data-overview-kr='Alerts handled automatically']").click();
  await expect(page.locator("[data-overview-init='SOAR playbook rollout']")).toContainText("of 7 done");
  await noSeriousA11y(page);
  await page.locator("[data-overview-kr='Alerts handled automatically']").getByRole("button", { name: "Quick view" }).click();
  await expect(page.getByRole("complementary", { name: "Alerts handled automatically" })).toBeVisible();
});

test("OKR-AC-96: with all four levels shown, Rows nests objective › key result › initiative › task with level labels, holds and a Help column", async ({ page }) => {
  // A key result's own task (a small action) sits directly under it.
  const kr = await id("key_results", "Alerts handled automatically");
  const [org] = await sql<{ org: string }>("select org_id as org from key_results where id = ?", [kr]);
  await sql("insert into tasks (id, org_id, key_result_id, title, status, sort, created_at, updated_at) values ('e2e-ac96', ?, ?, 'Tune the alert thresholds', 'todo', 99, 0, 0)", [org!.org, kr]);
  try {
    await page.goto(`${URL}&view=rows&show=objectives,krs,initiatives,tasks`);
    const box = page.locator("[data-box='strategy.company']");
    await expect(box.locator("header")).toContainText(/\d+ tasks/);
    const rows = box.getByRole("row");
    const order = await rows.evaluateAll((rs) => rs.map((r) => `${r.getAttribute("aria-level")}:${r.textContent?.match(/^(Obj|KR|Init|Task)/i)?.[0] ?? ""}`));
    expect(order.length).toBeGreaterThan(10);
    const alerts = box.getByRole("row", { name: /Alerts handled automatically/ });
    const alertsLevel = Number(await alerts.getAttribute("aria-level"));
    await expect(alerts).toContainText("KR");
    await expect(alerts.locator("[data-holds]")).toContainText("1 initiative · 8 tasks");
    const init = box.getByRole("row", { name: /SOAR playbook rollout/ });
    await expect(init).toContainText("Init");
    expect(Number(await init.getAttribute("aria-level"))).toBe(alertsLevel + 1);
    const own = box.getByRole("row", { name: /Tune the alert thresholds/ });
    await expect(own).toContainText("Task");
    expect(Number(await own.getAttribute("aria-level"))).toBe(alertsLevel + 1);
    await expect(box.getByRole("row", { name: /Connect the EDR to the SOAR platform/ })).toHaveAttribute("aria-level", String(alertsLevel + 2));
    await expect(box.getByRole("columnheader", { name: "Help" })).toBeVisible();
    // A closed row still says what it holds.
    await alerts.getByRole("button", { name: "Collapse" }).click();
    await expect(box.getByRole("row", { name: /SOAR playbook rollout/ })).toHaveCount(0);
    await expect(alerts.locator("[data-holds]")).toContainText("1 initiative");
    await noSeriousA11y(page);
  } finally {
    await sql("delete from tasks where id = 'e2e-ac96'");
  }
});

test("OKR-AC-97: Display changes the list in place, is saved for the person, Reset returns to the default, and Show stays as it was", async ({ page }) => {
  await page.goto(`${URL}&view=rows`);
  const box = page.locator("[data-box='strategy.company']");
  await expect(box.locator("[data-outline-group]").first()).toBeVisible();
  const show = await page.locator("[data-show-levels]").textContent();
  await page.evaluate(() => { (window as unknown as { marker: number }).marker = 1; });
  await page.locator("[data-display]").click();
  const menu = page.locator("[data-display-menu]");
  await menu.getByLabel("Group", { exact: true }).selectOption("none");
  await expect(box.locator("[data-outline-group]")).toHaveCount(0);
  await menu.getByLabel("Confidence").uncheck();
  await expect(box.getByRole("columnheader", { name: "Confidence" })).toHaveCount(0);
  await menu.getByLabel("Open levels").selectOption("objectives");
  await expect(box.getByRole("row", { name: /German revenue/ })).toHaveCount(0);
  // In place: no reload; Show untouched.
  expect(await page.evaluate(() => (window as unknown as { marker?: number }).marker)).toBe(1);
  await expect(page.locator("[data-show-levels]")).toHaveText(show!);
  await page.keyboard.press("Escape");
  await page.waitForLoadState("networkidle");
  // Saved for the person on this page.
  await page.goto(`${URL}&view=rows`);
  await expect(box.locator("[data-outline-group]")).toHaveCount(0);
  await expect(box.getByRole("columnheader", { name: "Confidence" })).toHaveCount(0);
  await page.locator("[data-display]").click();
  await page.locator("[data-display-reset]").click();
  await expect(box.locator("[data-outline-group]").first()).toBeVisible();
  await expect(box.getByRole("columnheader", { name: "Confidence" })).toBeVisible();
  await expect(box.getByRole("row", { name: /German revenue/ })).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-98: Cards shows one card per item at the lowest level shown, grouped under its parents; a card opens its side window", async ({ page }) => {
  await page.goto(`${URL}&view=cards`);
  const box = page.locator("[data-box='strategy.company']");
  await expect(box.locator("[data-level-cards='kr']")).toBeVisible();
  await expect(box.locator("[data-level-card]")).toHaveCount(10);
  await expect(box.locator("[data-card-group='Grow in DACH'] [data-level-card]")).toHaveCount(3);
  await page.goto(`${URL}&view=cards&show=objectives,krs,initiatives`);
  await expect(box.locator("[data-level-cards='init']")).toBeVisible();
  await expect(box.locator("[data-card-group='Best-in-class security operations › Alerts handled automatically'] [data-level-card='SOAR playbook rollout']")).toBeVisible();
  await noSeriousA11y(page);
  await box.locator("[data-level-card='SOAR playbook rollout']").click();
  await expect(page.getByRole("complementary", { name: "SOAR playbook rollout" })).toBeVisible();
});

test("OKR-AC-99: Start the view with sets the first column, each click opens the next, unticked levels are skipped, the path is in the link, arrows move", async ({ page }) => {
  await page.goto(`${URL}&view=columns&show=objectives,krs,initiatives,tasks`);
  const start = page.getByLabel("Start the view with");
  await start.selectOption("pillar");
  const col = (i: number) => page.locator("[data-column]").nth(i);
  await expect(col(0)).toContainText("Security at the core");
  await col(0).locator("[data-column-item='Security at the core']").click();
  await expect(col(1)).toHaveAttribute("data-column", "Objectives");
  await col(1).locator("[data-column-item='Best-in-class security operations']").click();
  await expect(col(2)).toHaveAttribute("data-column", "Key results");
  await col(2).locator("[data-column-item='Alerts handled automatically']").click();
  await expect(col(3).locator("[data-column-item='SOAR playbook rollout']")).toBeVisible();
  await expect(page).toHaveURL(/start=pillar&path=[\w-]+\.[\w-]+\.[\w-]+/);
  // Arrow keys: down within the column, right into the next one.
  await col(1).locator("[data-column-item='Best-in-class security operations']").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(col(0).locator("[aria-selected=true]")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(col(1).locator("[role=option]").first()).toBeFocused();
  // Untick key results: objectives lead straight to initiatives.
  await start.selectOption("objective");
  await page.locator("[data-show-levels]").click();
  await page.locator("[data-show-menu]").getByLabel("Key results").uncheck();
  await page.keyboard.press("Escape");
  await col(0).locator("[data-column-item='Best-in-class security operations']").click();
  await expect(col(1)).toHaveAttribute("data-column", "Initiatives");
  await expect(col(1).locator("[data-column-item='SOAR playbook rollout']")).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-100: N adds in place with Owner, Due and Supports; Enter saves with Undo, Escape cancels; the server refuses what the person may not create", async ({ page }) => {
  const [obj, kr] = [await id("objectives", "Best-in-class security operations"), await id("key_results", "Alerts handled automatically")];
  await page.goto(`${URL}&view=columns&show=objectives,krs,initiatives,tasks&path=${obj}.${kr}`);
  const inits = page.locator("[data-column='Initiatives']");
  await inits.locator("[data-column-item='SOAR playbook rollout']").focus();
  await page.keyboard.press("n");
  const form = page.locator("[data-quick-add='initiative']");
  await expect(form).toBeVisible();
  await expect(form.getByLabel("Owner")).toBeVisible();
  await expect(form.getByLabel("Due")).toBeVisible();
  await expect(form.getByLabel("Supports")).toHaveValue(kr);
  await form.getByLabel("Initiative").press("Escape");
  await expect(form).toHaveCount(0);
  await inits.locator("[data-column-add]").click();
  await form.getByLabel("Initiative").fill("Alert tuning sprint");
  await form.getByLabel("Initiative").press("Enter");
  await expect(page.locator("[data-toasts]")).toContainText('Initiative "Alert tuning sprint" added');
  await expect(inits.locator("[data-column-item='Alert tuning sprint']")).toBeVisible();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), undo(page, "Alert tuning sprint")]);
  await expect(inits.locator("[data-column-item='Alert tuning sprint']")).toHaveCount(0);
  await noSeriousA11y(page);
  // F13: a member who may not create initiatives for this key result is refused by the server.
  await be(page, /Ida L/);
  await page.goto(`${URL}&view=columns&show=objectives,krs,initiatives,tasks&path=${obj}.${kr}`);
  await inits.locator("[data-column-add]").click();
  await form.getByLabel("Initiative").fill("Not mine to add");
  await form.getByLabel("Initiative").press("Enter");
  await expect(form.getByRole("alert")).toBeVisible();
  expect(await sql("select id from initiatives where title = 'Not mine to add'")).toHaveLength(0);
  await be(page, /Tor L/);
});

test("OKR-AC-101: map cards show a status bar, progress and confidence with change and trend lines, Expand; Depth, Colour and Teams change it in place; notes and viewers", async ({ page }) => {
  await sql("delete from comments where \"on\" = 'map'");
  await page.goto(`${URL}&view=map`);
  const map = page.getByRole("application", { name: "Company map" });
  const grow = map.locator("[data-kind='objective']", { hasText: "Grow in DACH" });
  await expect(grow.locator("[data-status-bar]")).toHaveCount(1);
  await expect(grow.locator("[data-card-progress]")).toContainText(/\d+%/);
  await expect(grow.locator("[data-card-confidence]")).toContainText(/\d/);
  await expect(grow.locator("[data-sparkline]")).toHaveCount(2);
  await grow.getByRole("button", { name: "Expand" }).click();
  await expect(grow.locator("[data-card-krs] li")).toHaveCount(3);
  // Depth 4 adds strategic priorities; Colour by confidence; Teams.
  await expect(map.locator("[data-kind='pillar']")).toHaveCount(0);
  await page.getByLabel("Depth").selectOption("4");
  await expect(map.locator("[data-kind='pillar']").first()).toBeVisible();
  await expect(page).toHaveURL(/depth=4/);
  const before = await map.locator("[data-status-bar]").evaluateAll((els) => els.map((e) => e.getAttribute("data-status-bar")).join(","));
  await page.getByLabel("Colour").selectOption("confidence");
  await expect.poll(() => map.locator("[data-status-bar]").evaluateAll((els) => els.map((e) => e.getAttribute("data-status-bar")).join(","))).not.toBe(before);
  await page.getByRole("radio", { name: "Teams" }).click();
  await expect(map.locator("[data-kind='unit']").first()).toBeVisible();
  await expect(map.locator("[data-kind='objective']")).toHaveCount(0);
  await page.getByRole("radio", { name: "Objectives" }).click();
  // Viewers and notes.
  await expect(page.locator("[data-viewers]")).toContainText("viewing");
  await page.getByRole("button", { name: "0 notes" }).click();
  const notes = page.locator("[data-map-notes]");
  await notes.getByRole("textbox").first().fill("Security Operations should own the MDR link.");
  await notes.getByRole("button", { name: /^Post$/ }).first().click();
  await expect(page.getByRole("button", { name: "1 note" })).toBeVisible();
  await noSeriousA11y(page);
  await sql("delete from comments where \"on\" = 'map'");
});
