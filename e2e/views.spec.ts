import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();
const box = (page: Page) => page.locator("[data-box='execution.outline']");
const sw = (page: Page) => page.locator("[data-view-switch]");
const bar = (page: Page) => page.locator("[data-page-toolbar]");

test("the List view is kept for the person, and a shared link opens the same view and filter (AC26, AC30)", async ({ page, browser }) => {
  await page.goto("/northwind/execution?scope=all");
  await sw(page).getByRole("tab", { name: "Timeline" }).click();
  await expect(box(page).locator("[data-timeline]")).toBeVisible();
  await expect(page).toHaveURL(/view=timeline/);
  await noSeriousA11y(page);
  // Next visit without the parameter: the person's view is kept.
  await page.goto("/northwind/execution?scope=all");
  await expect(sw(page).getByRole("tab", { name: "Timeline" })).toHaveAttribute("aria-selected", "true");
  // Back to Table for this person; a shared link still opens Timeline with its search.
  await sw(page).getByRole("tab", { name: "Table" }).click();
  await bar(page).getByRole("textbox").first().fill("SOC");
  await expect(page).toHaveURL(/q=SOC/);
  const other = await (await browser.newContext()).newPage();
  await other.goto("/northwind/execution?scope=all&view=timeline&q=SOC");
  await expect(sw(other).getByRole("tab", { name: "Timeline" })).toHaveAttribute("aria-selected", "true");
  await expect(bar(other).getByRole("textbox").first()).toHaveValue("SOC");
  await expect(box(other).locator("[data-timeline-row]")).toHaveCount(1);
  await other.context().close();
});

test("moving a Timeline bar's end changes the objective's due date, logged in History, other viewers see it, with Undo (AC28)", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage();
  await other.goto("/northwind/execution?scope=all&view=timeline&q=SOC");
  await page.goto("/northwind/execution?scope=all&view=timeline&q=SOC");
  const row = box(page).locator("[data-timeline-row]").first();
  const before = await row.locator("[data-bar-due]").getAttribute("data-bar-due");
  const handle = row.getByRole("slider");
  await handle.focus();
  await handle.press("Shift+ArrowLeft");
  await handle.press("Shift+ArrowLeft");
  await handle.press("Enter");
  await expect(page.getByText(/now due \d{4}-\d{2}-\d{2}/)).toBeVisible();
  await expect(row.locator("[data-bar-due]")).not.toHaveAttribute("data-bar-due", before!);
  // The other viewer's Timeline follows without a reload.
  await expect(box(other).locator("[data-timeline-row]").first().locator("[data-bar-due]")).not.toHaveAttribute("data-bar-due", before!, { timeout: 15000 });
  await other.context().close();
  await row.click({ position: { x: 20, y: 10 } });
  const d = page.getByRole("complementary");
  await d.getByRole("tab", { name: "History" }).click();
  await expect(d.locator("[data-timeline-list]")).toContainText("edited due date");
  await undo(page, "now due");
  await expect(row.locator("[data-bar-due]")).toHaveAttribute("data-bar-due", before!);
});

test("Columns: Team, then a team's objectives, then the chosen objective's key results (AC29)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await sw(page).getByRole("tab", { name: "Columns" }).click();
  const cols = box(page).locator("[data-columns]");
  await cols.getByRole("option", { name: /Sales & Marketing/ }).click();
  const objs = cols.locator("[data-column='Objectives'] [role=option]");
  await expect(objs.first()).toBeVisible();
  const n = await objs.count();
  await objs.first().click();
  await expect(cols.locator("[data-column='Key results'] [role=option]").first()).toBeVisible();
  // Another team lists other objectives.
  await cols.getByRole("option", { name: /Security Operations/ }).click();
  await expect(cols.locator("[data-column='Key results']")).toContainText("Choose an objective.");
  await noSeriousA11y(page);
  expect(n).toBeGreaterThan(0);
  // "+" rows add under the item selected to the left; ⌥ L links the selected objective to another team's key result.
  await cols.getByRole("option", { name: /A faster, calmer SOC/ }).click();
  // F2: a key result's initiatives in the fourth column; "Open the key result" opens its drawer.
  await cols.locator("[data-column='Key results']").getByRole("option", { name: /playbook/i }).click();
  await expect(cols.locator("[data-column='Initiatives']")).toContainText("SOAR playbook rollout");
  await cols.locator("[data-column='Initiatives']").getByRole("button", { name: "Open the key result" }).click();
  await expect(page.getByRole("complementary")).toContainText(/playbook/i);
  await page.keyboard.press("Escape");
  await cols.locator("[data-column='Key results']").getByRole("button", { name: "+ Add key result" }).click();
  await expect(page.locator("[data-side-form]:has([data-kr-form])")).toBeVisible();
  await page.locator("[data-side-form]:has([data-kr-form])").getByRole("button", { name: "Cancel" }).click();
  await expect(cols.locator("[data-column='Objectives']").getByRole("button", { name: "+ Add objective" })).toBeVisible();
  await cols.getByRole("option", { name: /A faster, calmer SOC/ }).focus();
  await page.keyboard.press("Alt+KeyL");
  const lf = page.locator("[data-link-form]");
  await expect(lf).toBeVisible();
  const pick = lf.getByLabel("Supports the key result");
  const choice = await pick.locator("option").nth(1).getAttribute("value");
  await pick.selectOption(choice!);
  await lf.getByRole("button", { name: "Link" }).click();
  await expect(page.locator("[data-toasts]")).toContainText("now supports");
  await undo(page, "now supports");
  // The view is kept per person: wait until Table is saved so the next tests start there.
  await sw(page).getByRole("tab", { name: "Table" }).click();
  await expect(page).not.toHaveURL(/view=columns/);
});

test("dropping a Kanban card in another status column asks for a reason; Cancel changes nothing; Undo (AC27)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=kanban");
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: /Paul W\./ }).click();
  await expect(page.getByRole("button", { name: /signed in as Paul W\./i })).toBeVisible();
  await page.goto("/northwind/execution?tab=kanban");
  const card = () => page.locator("article", { has: page.locator("[data-card='Hamburg partners signed']") });
  const col = (s: string) => page.locator(`section[data-column='${s}']`);
  await expect(col("off_track").locator("[data-card='Hamburg partners signed']")).toBeVisible();
  await card().dragTo(col("at_risk"));
  const f = page.locator("[data-override-form]");
  await expect(f).toBeVisible();
  await f.getByRole("button", { name: "Cancel" }).click();
  await expect(col("off_track").locator("[data-card='Hamburg partners signed']")).toBeVisible();
  // Keyboard drag: Space picks the card up, ← chooses the column, Escape cancels; Space drops, the same as a drop.
  await card().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Escape");
  await expect(f).toBeHidden();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(f).toBeVisible();
  await f.getByRole("button", { name: "Cancel" }).click();

  await card().dragTo(col("at_risk"));
  await f.getByRole("button", { name: "Override status" }).click();
  await expect(f.getByRole("alert")).toBeVisible();
  await f.getByLabel(/Why override/).fill("HanseNet paused all partner contracts until March.");
  await f.getByRole("button", { name: "Override status" }).click();
  await expect(col("at_risk").locator("[data-card='Hamburg partners signed']")).toBeVisible();
  // F14: the override is a marker on the progress chart.
  await card().click();
  await expect(page.getByRole("complementary").locator("[data-trend]")).toContainText("Status overridden to At risk: HanseNet paused");
  // F11: a chart point starts a comment on that week.
  await page.getByRole("complementary").locator("[data-trend-point]").last().click();
  await expect(page.getByRole("complementary").locator("[data-discussion=kr] > [data-composer] textarea")).toHaveValue(/^\S.* \(.+\): $/);
  await page.keyboard.press("Escape");
  await undo(page, "Hamburg partners signed");
  await expect(col("off_track").locator("[data-card='Hamburg partners signed']")).toBeVisible();
});

test("two people edit the description at the same time: both changes are kept (AC20)", async ({ page, browser }) => {
  const openObj = async (p: Page) => {
    await p.goto("/northwind/execution?scope=all&q=SOC");
    await p.getByText("A faster, calmer SOC").first().click();
    const d = p.getByRole("complementary", { name: "A faster, calmer SOC" });
    await d.locator("[data-description]").getByRole("button", { name: "Edit description" }).click();
    return d.locator("[data-description]");
  };
  const other = await (await browser.newContext()).newPage();
  const a = await openObj(page);
  const b = await openObj(other);
  const add = async (box: ReturnType<Page["locator"]>, line: string) => {
    const area = box.getByLabel("Why it matters and what done looks like");
    await area.fill(`${await area.inputValue()}\n${line}`);
    await box.getByRole("button", { name: "Save" }).click();
  };
  await add(a, "Owner of the triage rota: Rui A.");
  await expect(page.getByText('Description of "A faster, calmer SOC" saved')).toBeVisible();
  await add(b, "Review in week 6.");
  await expect(other.getByText("someone else's changes were kept too")).toBeVisible();
  await expect(b.locator("[data-description-text]")).toContainText("Owner of the triage rota: Rui A.");
  await expect(b.locator("[data-description-text]")).toContainText("Review in week 6.");
  await undo(other, "kept too");
  await expect(b.locator("[data-description-text]")).not.toContainText("Review in week 6.");
  await other.context().close();
  await undo(page, 'Description of "A faster, calmer SOC" saved');
});

test("two people edit an objective at the same time: each field is saved on its own, both changes are kept (AC20)", async ({ page, browser }) => {
  const openForm = async (p: Page) => {
    await p.goto("/northwind/execution?scope=all&q=SOC");
    await p.getByText("A faster, calmer SOC").first().click();
    const d = p.getByRole("complementary", { name: "A faster, calmer SOC" });
    await drawerMore(d);
    await d.getByRole("button", { name: "Edit", exact: true }).click();
    return p.locator("[data-side-form]:has([data-objective-form])");
  };
  const other = await (await browser.newContext()).newPage();
  const a = await openForm(page);
  const b = await openForm(other);
  await a.getByLabel("Tags").fill("triage");
  await a.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved A faster, calmer SOC")).toBeVisible();
  // B opened the form before A saved and changes another field: A's tags survive.
  await b.getByLabel("Type").selectOption("aspirational");
  await b.getByRole("button", { name: "Save" }).click();
  await expect(other.getByText("Saved A faster, calmer SOC")).toBeVisible();
  const c = await openForm(other);
  await expect(c.getByLabel("Tags")).toHaveValue("triage");
  await expect(c.getByLabel("Type")).toHaveValue("aspirational");
  // Both changing the same field to different values is refused, naming the field.
  await c.getByLabel("Tags").fill("rota");
  const a2 = await openForm(page);
  await a2.getByLabel("Tags").fill("week 6");
  await a2.getByRole("button", { name: "Save" }).click();
  await c.getByRole("button", { name: "Save" }).click();
  await expect(c.getByRole("alert")).toContainText("Someone else changed the tags");
  await other.context().close();
  // Leave the demo data as it was.
  const r = await openForm(page);
  await r.getByLabel("Tags").fill("");
  await r.getByLabel("Type").selectOption("committed");
  await r.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved A faster, calmer SOC")).toBeVisible();
});

/** HTML drag and drop by events (a mouse drag over the narrow team columns is not reliable headless). */
async function drop(page: Page, from: import("@playwright/test").Locator, to: import("@playwright/test").Locator) {
  const dt = await page.evaluateHandle(() => new DataTransfer());
  await from.dispatchEvent("dragstart", { dataTransfer: dt });
  await to.dispatchEvent("dragover", { dataTransfer: dt });
  await to.dispatchEvent("drop", { dataTransfer: dt });
}

test("Kanban by team or owner shows objective cards; a drop moves the objective after a confirm; Undo (F2)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: /Tor L\./ }).click();
  await expect(page.getByRole("button", { name: /signed in as Tor L\./i })).toBeVisible();
  await page.goto("/northwind/execution?view=kanban&scope=all");
  await page.locator("[data-kanban-by]").selectOption("team");
  await expect(page).toHaveURL(/by=team/);
  const SOC = "A faster, calmer SOC";
  const card = () => page.locator("article", { has: page.locator(`[data-objective-card='${SOC}']`) });
  const from = await page.locator("section[data-column]", { has: page.locator(`[data-objective-card='${SOC}']`) }).getAttribute("data-column");
  const target = page.locator(`section[data-column]:not([data-column='${from}'])`).first();
  const to = await target.getAttribute("data-column");
  await noSeriousA11y(page);
  await drop(page, card(), target);
  const c = page.locator("[data-move-confirm]");
  await c.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(`section[data-column='${from}'] [data-objective-card='${SOC}']`)).toBeVisible();
  await drop(page, card(), target);
  await c.getByRole("button", { name: "Move" }).click();
  await expect(page.locator(`section[data-column='${to}'] [data-objective-card='${SOC}']`)).toBeVisible();
  await undo(page, SOC);
  await expect(page.locator(`section[data-column='${from}'] [data-objective-card='${SOC}']`)).toBeVisible();
  // By owner: a drop opens the hand-over with that person picked.
  await page.locator("[data-kanban-by]").selectOption("owner");
  const ownerCol = page.locator("section[data-column]:not([data-column='none'])", { hasNot: page.locator(`[data-objective-card='${SOC}']`) }).first();
  const who = await ownerCol.getAttribute("data-column");
  await drop(page, card(), ownerCol);
  await expect(page.locator("[data-handover-form] select")).toHaveValue(who!);
  await page.locator("[data-handover-form]").getByRole("button", { name: "Cancel" }).click();
});
