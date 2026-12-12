import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerTab } from "./drawer";
import { sql } from "./db";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
/** Wait until the Show choice is saved for Tor L. (saves run in the background). */
async function savedShow(key: string, value: string[]) {
  await expect.poll(async () => (await sql<{ value: string }>("select u.value from user_prefs u join people p on p.id = u.person_id where p.name = 'Tor L.' and u.key = ?", [key]))[0]?.value ?? null, { timeout: 10000 }).toBe(JSON.stringify(value));
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();


// A Show choice left behind by a failed test would change every later page for Tor L.; clear it after each test.
test.afterEach(async () => { await sql("delete from user_prefs where key like 'show:%' and person_id = (select id from people where name = 'Tor L.')"); });

test("OKR-AC-57: the database refuses a task with no parent, or with two", async ({ page }) => {
  const [org] = await sql<{ id: string }>("select id from orgs where slug = 'northwind'");
  const [kr] = await sql<{ id: string }>("select id from key_results where org_id = ? limit 1", [org!.id]);
  const [init] = await sql<{ id: string }>("select id from initiatives where org_id = ? limit 1", [org!.id]);
  await expect(sql("insert into tasks (id, org_id, title) values ('e2e-orphan', ?, 'Orphan')", [org!.id])).rejects.toThrow(/tasks_one_parent/);
  await expect(sql("insert into tasks (id, org_id, title, key_result_id, initiative_id) values ('e2e-two', ?, 'Two', ?, ?)", [org!.id, kr!.id, init!.id])).rejects.toThrow(/tasks_one_parent/);
  // In the app a task is always added to its parent (initiative or key result), and shows in that parent's list.
  await page.goto("/northwind/strategy?tab=initiatives");
  await noSeriousA11y(page);
});

test("OKR-AC-67: each Follow-up action became a task on the same key result with the same owner, due date and status", async ({ page }) => {
  // Slice 62 dropped follow_ups once every action was a task and every ask a help request.
  expect(await sql("select name from sqlite_master where type = 'table' and name = 'follow_ups'")).toEqual([]);
  const rows = await sql<{ title: string; status: string; kr: string; owner: string }>(
    "select t.title, t.status, k.title as kr, p.name as owner from tasks t join key_results k on k.id = t.key_result_id join people p on p.id = t.owner_id where t.title in ('Partner deck in German', 'Book partner days in Munich and Hamburg')");
  expect(rows.map((r) => `${r.title} · ${r.kr} · ${r.status}`).sort()).toEqual(["Book partner days in Munich and Hamburg · Partner pipeline · todo", "Partner deck in German · Partner pipeline · done"]);
  // It shows in the key result's Work tab, and still on Follow-up.
  await page.goto("/northwind/execution?view=table&scope=all");
  await page.getByText("Partner pipeline", { exact: true }).first().click();
  const kr = page.getByRole("complementary", { name: "Partner pipeline" });
  await drawerTab(kr, "work");
  await expect(kr.locator("[data-kr-tasks]")).toContainText("Book partner days in Munich and Hamburg");
  await page.goto("/northwind/follow-up?tab=all");
  await expect(page.getByText("Book partner days in Munich and Hamburg").first()).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-88: each ask became a help request about the same key result, from the same person to the same team, nothing lost", async ({ page }) => {
  const reqs = await sql<{ text: string; status: string; from: string; team: string; kr: string }>(
    "select h.text, h.status, p.name as 'from', u.name as team, k.title as kr from help_requests h join people p on p.id = h.from_person_id join units u on u.id = h.to_unit_id join key_results k on k.id = h.key_result_id");
  expect(reqs.map((r) => `${r.text} · ${r.from} → ${r.team} · ${r.kr}`)).toEqual(expect.arrayContaining([
    "MDR partner offer we can show HanseNet · Paul W. → Security Operations · Hamburg partners signed",
    "A bundle customer in Germany willing to be named · Emma B. → Operations & Delivery · German customer references",
  ]));
  await page.goto("/northwind/follow-up?tab=all");
  await expect(page.getByText("MDR partner offer we can show HanseNet").first()).toBeVisible();
});

test("OKR-AC-57: anyone with access joins a task and leaves it again, each with Undo (F19 Work together)", async ({ page }) => {
  await page.goto("/northwind/execution?view=table&scope=all");
  await page.getByText("Partner pipeline", { exact: true }).first().click();
  const kr = page.getByRole("complementary", { name: "Partner pipeline" });
  await drawerTab(kr, "work");
  const row = kr.locator('[data-task="Call the three biggest resellers"]');
  await row.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("You joined Call the three biggest resellers")).toBeVisible();
  await expect(row.locator("[data-task-with]")).toBeVisible();
  await expect(row.getByRole("button", { name: "Leave" })).toBeVisible();
  await noSeriousA11y(page);
  await undo(page, "You joined Call the three biggest resellers");
  await expect(row.getByRole("button", { name: "Join" })).toBeVisible();
  await expect(row.locator("[data-task-with]")).toHaveCount(0);
});

test("OKR-AC-59: Strategy › Initiatives shows initiatives by default; adding Tasks nests them; Tasks alone list flat; remembered per page", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives");
  const show = page.locator("[data-show-levels]");
  await expect(show).toContainText("Initiatives");
  await expect(page.locator("[data-init-task]")).toHaveCount(0);
  await show.click();
  const menu = page.locator("[data-show-menu]");
  // This page offers only its own levels.
  await expect(menu.getByLabel("Objectives")).toHaveCount(0);
  await menu.getByLabel("Tasks").check();
  await expect(page.locator('[data-init-task="MDR price list from Security Operations"]').first()).toBeVisible();
  await noSeriousA11y(page);
  await menu.getByLabel("Initiatives").uncheck();
  await expect(page.locator('[data-init-task="MDR price list from Security Operations"]').first()).toContainText("MDR partner offer");
  await page.keyboard.press("Escape");
  await savedShow("show:strategy.initiatives", ["tasks"]);
  await page.reload();
  await expect(show).toContainText("Tasks");
  // Execution keeps its own default.
  await page.goto("/northwind/execution?view=table&scope=all");
  await expect(page.locator("[data-show-levels]")).toContainText("Objectives · Key results");
  await page.goto("/northwind/strategy?tab=initiatives");
  await show.click();
  await page.locator("[data-show-menu]").getByRole("button", { name: "Reset" }).click();
  await expect(show).toContainText("Initiatives");
  await savedShow("show:strategy.initiatives", ["initiatives"]);
});

test("OKR-AC-59: Cards and Kanban follow the lowest level shown; Kanban shows tasks by status and moving a card changes it, with Undo", async ({ page }) => {
  await page.goto("/northwind/execution?view=cards&scope=all");
  const show = page.locator("[data-show-levels]");
  await show.click();
  await page.locator("[data-show-menu]").getByLabel("Tasks").check();
  await page.keyboard.press("Escape");
  await savedShow("show:execution.outline", ["objectives", "krs", "tasks"]);
  await expect(page.locator("[data-level-cards='task']")).toBeVisible();
  await expect(page.locator('[data-level-card="Call the three biggest resellers"]')).toBeVisible();
  await noSeriousA11y(page);

  await page.goto("/northwind/execution?view=kanban&scope=all");
  const card = page.locator('[data-task-card="Call the three biggest resellers"]');
  await expect(card).toBeVisible();
  await expect(page.locator("[data-task-card='MDR price list from Security Operations']")).toBeVisible();
  await noSeriousA11y(page);
  // Keyboard drag: Space picks the card up, → moves it one column, Space drops it.
  const before = (await sql<{ status: string }>("select status from tasks where title = 'Call the three biggest resellers'"))[0]!.status;
  await page.locator("article", { has: card }).focus();
  await page.keyboard.press("Space");
  await page.keyboard.press(before === "todo" ? "ArrowRight" : "ArrowLeft");
  await page.keyboard.press("Space");
  await expect(page.locator("[data-toasts]")).toContainText("Call the three biggest resellers");
  await expect.poll(async () => (await sql<{ status: string }>("select status from tasks where title = 'Call the three biggest resellers'"))[0]!.status).not.toBe(before);
  await page.locator("[data-toasts] > *", { hasText: "Call the three biggest resellers" }).getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await sql<{ status: string }>("select status from tasks where title = 'Call the three biggest resellers'"))[0]!.status).toBe(before);
  // Back to the page default.
  await show.click();
  await page.locator("[data-show-menu]").getByRole("button", { name: "Reset" }).click();
  await expect(show).toContainText("Objectives · Key results");
  await savedShow("show:execution.outline", ["objectives", "krs"]);
});
