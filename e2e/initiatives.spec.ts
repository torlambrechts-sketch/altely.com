import { test, expect, type Page } from "@playwright/test";
import { drawerTab } from "./drawer";
import { sql } from "./db";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
/** Wait until the Show choice is saved for Tor L. (saves run in the background). */
async function savedShow(key: string, value: string[]) {
  await expect.poll(async () => (await sql<{ value: string }>("select u.value from user_prefs u join people p on p.id = u.person_id where p.name = 'Tor L.' and u.key = ?", [key]))[0]?.value ?? null, { timeout: 10000 }).toBe(JSON.stringify(value));
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();


// A Show choice left behind by a failed test would change every later page for Tor L.; clear it after each test.
test.afterEach(async () => { await sql("delete from user_prefs where key like 'show:%' and person_id = (select id from people where name = 'Tor L.')"); });

test("Strategy › Initiatives lists the work, workload and capacity; an admin adds an initiative, then Undo (F4)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives");
  await expect(page.getByRole("heading", { name: "Initiatives", level: 1 })).toBeVisible();
  await expect(page.getByText("MDR partner offer").first()).toBeVisible();
  await expect(page.locator("[data-hours-left]").first()).toBeVisible();
  await expect(page.locator("[data-capacity]").first()).toBeVisible();
  await noSeriousA11y(page);

  await page.getByRole("button", { name: "New initiative" }).click();
  const f = page.locator("[data-initiative-form]");
  await f.getByLabel("Title").fill("Partner portal in German");
  await f.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText('Initiative "Partner portal in German" added')).toBeVisible();
  await expect(page.getByRole("button", { name: /Partner portal in German/ }).or(page.getByText("Partner portal in German")).first()).toBeVisible();
  await undo(page, "Partner portal in German");
  await expect(page.locator("table").getByText("Partner portal in German")).toHaveCount(0);
});

test("OKR-AC-89: the initiative side window shows its key results; a key result shows 'Work done, outcome not moving' (F4)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives&open=init:x");
  await page.getByText("German reference programme").first().click();
  const d = page.getByRole("complementary", { name: "German reference programme" });
  await expect(d.locator("[data-serves]")).toContainText("German customer references");
  await d.getByRole("link", { name: "German customer references" }).click();
  const kr = page.getByRole("complementary", { name: "German customer references" });
  await drawerTab(kr, "work");
  await expect(kr.locator("[data-not-moving]")).toContainText("Work done, outcome not moving");
  await expect(kr.locator("[data-work-item]")).toContainText("German reference programme");
});

test("a lead links work to a key result and unlinks it, each with Undo (F4, AC3)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  await page.getByRole("button", { name: /Automation playbooks live/ }).first().click();
  const d = page.getByRole("complementary", { name: "Automation playbooks live" });
  await drawerTab(d, "work");
  const w = d.locator("[data-kr-work]");
  await expect(w.locator("[data-work-item]")).toHaveCount(1);
  await expect(w).toContainText("SOAR playbook rollout");
  await expect(w).toContainText("1 blocked");
  await noSeriousA11y(page);

  await w.getByRole("button", { name: "Link work" }).click();
  await w.locator("[data-add-work] select").selectOption({ label: "Night shift triage rota · Security Operations" });
  await w.getByRole("button", { name: "Link", exact: true }).click();
  await expect(page.getByText('"Night shift triage rota" linked')).toBeVisible();
  await expect(w.locator("[data-work-item]")).toHaveCount(2);
  await undo(page, "Night shift triage rota");
  await expect(w.locator("[data-work-item]")).toHaveCount(1);

  await w.locator("[data-work-item]").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByText("Initiative unlinked")).toBeVisible();
  await expect(w.locator("[data-work-item]")).toHaveCount(0);
  await undo(page, "Initiative unlinked");
  await expect(w.locator("[data-work-item]")).toHaveCount(1);
});

test("OKR-AC-57, OKR-AC-58: tasks on an initiative: quick add, tick to complete, blocked needs a reason; counts come from the tasks; Undo", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives");
  await expect(page.getByRole("row", { name: /MDR partner offer/ })).toContainText("1 of 5 done · 2 blocked");
  await page.getByText("MDR partner offer").first().click();
  const d = page.getByRole("complementary", { name: "MDR partner offer" });
  await drawerTab(d, "tasks");
  const list = d.locator("[data-task-list]");
  await expect(list.locator("[data-task-group='blocked']")).toContainText("Blocked: Pricing not agreed with finance");
  await noSeriousA11y(page);

  await list.getByLabel("Add a task").fill("Partner FAQ");
  await list.getByLabel("Add a task").press("Enter");
  await expect(page.getByText("Task added: Partner FAQ")).toBeVisible();
  await expect(list.locator("[data-task-group='todo']")).toContainText("Partner FAQ");
  await expect(page.getByRole("row", { name: /MDR partner offer/ })).toContainText("1 of 6 done · 2 blocked");

  await list.getByRole("checkbox", { name: "Done: Partner FAQ" }).click();
  await expect(page.getByText("Done: Partner FAQ", { exact: true }).last()).toBeVisible();
  await expect(page.getByRole("row", { name: /MDR partner offer/ })).toContainText("2 of 6 done · 2 blocked");
  await undo(page, "Done: Partner FAQ");
  await expect(page.getByRole("row", { name: /MDR partner offer/ })).toContainText("1 of 6 done · 2 blocked");

  await list.getByLabel("Status of Partner FAQ").selectOption("blocked");
  // AC60: Blocked asks who can unblock it and sends the help request in the same step.
  const b = page.getByRole("dialog", { name: "Ask for help" });
  await expect(b.locator("[data-help-block]")).toBeChecked();
  await b.getByRole("button", { name: "Send request" }).click();
  await expect(b.getByRole("alert")).toContainText("Pick a person or a team");
  await b.getByLabel("Pick a team").selectOption({ label: "Finance" });
  await b.getByLabel("What do you need?").fill("Waiting for legal");
  await b.getByRole("button", { name: "Send request" }).click();
  await expect(list.locator("[data-task-group='blocked']")).toContainText("Blocked: Waiting for legal");
  await expect(page.getByRole("row", { name: /MDR partner offer/ })).toContainText("1 of 6 done · 3 blocked");

  await list.getByRole("button", { name: "Delete Partner FAQ" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Task deleted: Partner FAQ")).toBeVisible();
  await expect(page.getByRole("row", { name: /MDR partner offer/ })).toContainText("1 of 5 done · 2 blocked");
});

test("OKR-AC-68: a key result lists its own tasks and the task completion beside it; tasks never move its progress", async ({ page }) => {
  await page.goto("/northwind/execution?view=table&scope=all");
  await page.getByText("Partner pipeline", { exact: true }).first().click();
  const kr = page.getByRole("complementary", { name: "Partner pipeline" });
  const progress = await kr.locator("[data-kr-summary]").textContent() ?? "";
  await drawerTab(kr, "work");
  const tasks = kr.locator("[data-kr-tasks]");
  await expect(tasks).toContainText("Call the three biggest resellers");
  await expect(kr.locator("[data-task-completion]").first()).toContainText(/Tasks \d+ of \d+ done/);
  await tasks.getByLabel("Add a task").fill("Book a partner lunch");
  await tasks.getByLabel("Add a task").press("Enter");
  await expect(page.getByText("Task added: Book a partner lunch")).toBeVisible();
  await expect(tasks).toContainText("Book a partner lunch");
  await tasks.getByRole("checkbox", { name: "Done: Book a partner lunch" }).click();
  await expect(page.getByText("Done: Book a partner lunch", { exact: true }).last()).toBeVisible();
  await drawerTab(kr, "overview");
  await expect(kr.locator("[data-kr-summary]")).toHaveText(progress);
  await drawerTab(kr, "work");
  await undo(page, "Task added: Book a partner lunch");
  await expect(tasks).not.toContainText("Book a partner lunch");
});

test("OKR-AC-59: Execution › Show adds initiatives and tasks to the tree; lower levels alone list flat; remembered; Reset", async ({ page }) => {
  await page.goto("/northwind/execution?view=table&scope=all");
  const show = page.locator("[data-show-levels]");
  await expect(show).toContainText("Objectives · Key results");
  await expect(page.locator("[data-outline-init]")).toHaveCount(0);
  await show.click();
  const menu = page.locator("[data-show-menu]");
  await menu.getByLabel("Initiatives").check();
  await expect(page.locator("[data-outline-init]").first()).toBeVisible();
  await menu.getByLabel("Tasks").check();
  await expect(show).toContainText("All levels");
  await expect(page.locator('[data-outline-task="Call the three biggest resellers"]')).toContainText("key result task");
  await expect(page.locator('[data-outline-init="MDR partner offer"]').first()).toBeVisible();
  await noSeriousA11y(page);
  // Without objectives and key results, initiatives list flat with what they belong to.
  await menu.getByLabel("Objectives").uncheck();
  await menu.getByLabel("Key results").uncheck();
  await expect(page.locator('[data-outline-task="Call the three biggest resellers"]')).toContainText("Partner pipeline");
  await page.keyboard.press("Escape");
  // Remembered per person and page.
  await savedShow("show:execution.outline", ["initiatives", "tasks"]);
  await page.reload();
  await expect(show).toContainText("Initiatives · Tasks");
  // A task row opens its parent's side window.
  await page.locator('[data-outline-task="Call the three biggest resellers"]').click();
  await expect(page.getByRole("complementary", { name: "Partner pipeline" })).toBeVisible();
  await page.keyboard.press("Escape");
  // Let the side window finish closing (a navigation) before the next save.
  await expect(page).not.toHaveURL(/open=/);
  await page.waitForLoadState("networkidle");
  await show.click();
  await page.locator("[data-show-menu]").getByRole("button", { name: "Reset" }).click();
  await expect(show).toContainText("Objectives · Key results");
  await expect(page.locator("[data-outline-init]")).toHaveCount(0);
  // The reset is saved for this person (other tests rely on the page default).
  await savedShow("show:execution.outline", ["objectives", "krs"]);
  await page.reload();
  await expect(show).toContainText("Objectives · Key results");
});
