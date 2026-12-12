import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerTab } from "./drawer";
import { sql } from "./db";

// Slice 62 (F19): help requests and working together.
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();
/** Open the MDR partner offer initiative's Tasks tab as this person. */
async function mdrTasks(page: Page, who: RegExp) {
  const [i] = await sql<{ id: string }>("select id from initiatives where title = 'MDR partner offer'");
  await page.goto("/northwind/strategy?tab=initiatives");
  await be(page, who);
  await page.goto(`/northwind/strategy?tab=initiatives&open=init:${i!.id}`);
  const d = page.getByRole("complementary", { name: "MDR partner offer" });
  await drawerTab(d, "tasks");
  return d;
}
const requests = (text: string) => sql<{ status: string; accepted: string | null }>("select h.status, p.name as accepted from help_requests h left join people p on p.id = h.accepted_by_id where h.text = ?", [text]);

test("OKR-AC-60: marking a task Blocked asks who can unblock it and sends the help request in the same step; the blocked task shows on its key result", async ({ page }) => {
  await page.goto("/northwind/execution?view=table&scope=all");
  await page.getByText("Partner pipeline", { exact: true }).first().click();
  const kr = page.getByRole("complementary", { name: "Partner pipeline" });
  await drawerTab(kr, "work");
  const tasks = kr.locator("[data-kr-tasks]");
  await tasks.getByLabel("Status of Update the partner pipeline sheet").selectOption("blocked");
  const form = page.getByRole("dialog", { name: "Ask for help" });
  await expect(form).toContainText("Update the partner pipeline sheet");
  await expect(form.locator("[data-help-block]")).toBeChecked();
  await form.getByRole("button", { name: "Person" }).click();
  await form.getByLabel("Pick a person").selectOption({ label: "Hanna S." });
  await form.getByLabel("What do you need?").fill("Access to the CRM export");
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Help request sent; the task is blocked until someone helps")).toBeVisible();
  await expect(tasks.locator("[data-task-group='blocked']")).toContainText("Blocked: Access to the CRM export");
  await expect(tasks.locator("[data-help='Access to the CRM export']")).toContainText("Hanna S.");
  expect(await requests("Access to the CRM export")).toEqual([{ status: "open", accepted: null }]);
  // One Undo takes back both the request and the Blocked status.
  await undo(page, "Help request sent");
  await expect(tasks.locator("[data-task-group='blocked']")).toHaveCount(0);
  await expect.poll(() => requests("Access to the CRM export")).toEqual([]);
});

test("OKR-AC-61: a team member accepts a request about a task and joins it; the first accept takes it; Undo", async ({ page }) => {
  const d = await mdrTasks(page, /Hanna S\./);
  const card = d.locator("[data-help='Agree the MDR partner pricing with us']");
  await expect(card).toContainText("Samuel O. → Finance");
  await noSeriousA11y(page);
  await card.getByRole("button", { name: "Accept: Agree the MDR partner pricing with us" }).click();
  await expect(page.getByText("You are helping with MDR price list from Security Operations and joined the task")).toBeVisible();
  const withLine = d.locator('[data-task="MDR price list from Security Operations"] [data-task-with]');
  await expect(withLine).toContainText("Hanna S.");
  expect(await requests("Agree the MDR partner pricing with us")).toEqual([{ status: "accepted", accepted: "Hanna S." }]);
  // Undo takes back the accept and the join together.
  await undo(page, "You are helping with");
  await expect(withLine).toHaveCount(0);
  await card.getByRole("button", { name: "Accept: Agree the MDR partner pricing with us" }).click();
  await expect(withLine).toContainText("Hanna S.");
  // Taken: another Finance member no longer sees Accept.
  await mdrTasks(page, /Jonas H\./);
  await expect(card).toContainText("Hanna S. is helping");
  await expect(card.getByRole("button", { name: /^Accept/ })).toHaveCount(0);
  await sql("update help_requests set status = 'open', accepted_by_id = null where text = 'Agree the MDR partner pricing with us'");
  await sql("delete from task_collaborators");
});

test("OKR-AC-61: a person asked gets it in the Inbox; declining needs a reason and tells the asker; the asker withdraws and marks done, with Undo", async ({ page }) => {
  let d = await mdrTasks(page, /Paul W\./);
  await d.getByRole("button", { name: "Ask for help: Partner kick-off deck" }).click();
  const form = page.getByRole("dialog", { name: "Ask for help" });
  await expect(form.locator("[data-help-block]")).not.toBeChecked();
  await form.getByRole("button", { name: "Person" }).click();
  await form.getByLabel("Pick a person").selectOption({ label: "Jonas H." });
  await form.getByLabel("What do you need?").fill("Budget line for the kick-off");
  await form.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Help request sent", { exact: true })).toBeVisible();
  const card = d.locator("[data-help='Budget line for the kick-off']");
  await expect(card).toContainText("Open");

  await page.goto("/northwind/inbox");
  await be(page, /Jonas H\./);
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Paul W. asks for help on Partner kick-off deck");
  d = await mdrTasks(page, /Jonas H\./);
  await card.getByRole("button", { name: "Decline: Budget line for the kick-off" }).click();
  const dialog = page.getByRole("dialog", { name: "Decline this request" });
  await dialog.getByRole("button", { name: "Decline" }).click();
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Why can't you help?").fill("No budget left this quarter");
  await dialog.getByRole("button", { name: "Decline" }).click();
  await expect(card.locator("[data-decline-reason]")).toContainText("No budget left this quarter");
  await undo(page, "Declined: Budget line for the kick-off");
  await expect(card).toContainText("Open");
  await card.getByRole("button", { name: "Decline: Budget line for the kick-off" }).click();
  await dialog.getByLabel("Why can't you help?").fill("No budget left this quarter");
  await dialog.getByRole("button", { name: "Decline" }).click();
  await page.goto("/northwind/inbox");
  await be(page, /Paul W\./);
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Jonas H. declined your ask: Budget line for the kick-off");

  // The asker withdraws an open request (Undo brings it back) and marks one done.
  d = await mdrTasks(page, /Paul W\./);
  await d.getByRole("button", { name: "Ask for help: MDR partner offer" }).click();
  await form.getByLabel("Pick a team").selectOption({ label: "Finance" });
  await form.getByLabel("What do you need?").fill("A margin check on the bundle");
  await form.getByRole("button", { name: "Send request" }).click();
  const mine = d.locator("[data-help='A margin check on the bundle']");
  await mine.getByRole("button", { name: "Withdraw: A margin check on the bundle" }).click();
  await expect(mine).toHaveCount(0);
  await undo(page, "Request withdrawn");
  await expect(mine).toBeVisible();
  await mine.getByRole("button", { name: "Mark done: A margin check on the bundle" }).click();
  await expect(mine).toContainText("Done");
  expect(await requests("A margin check on the bundle")).toEqual([{ status: "done", accepted: null }]);
});

test("OKR-AC-63: a person who joins a task is told about its status changes and comments", async ({ page }) => {
  let d = await mdrTasks(page, /Hanna S\./);
  const row = d.locator('[data-task="Shortlist 10 MSP partners"]');
  await row.getByRole("button", { name: "Join" }).click();
  await expect(page.getByText("You joined Shortlist 10 MSP partners")).toBeVisible();
  d = await mdrTasks(page, /Paul W\./);
  await row.getByRole("button", { name: /^Discussion · \d+: Shortlist 10 MSP partners/ }).click();
  await row.locator("[data-discussion='task']").getByLabel("New comment").fill("Six of ten signed the NDA");
  await row.locator("[data-discussion='task']").getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Comment posted")).toBeVisible();
  await row.getByLabel("Status of Shortlist 10 MSP partners").selectOption("done");
  await expect(page.getByText("Done: Shortlist 10 MSP partners")).toBeVisible();
  await page.goto("/northwind/inbox");
  await be(page, /Hanna S\./);
  const inbox = page.locator("[data-box='inbox.list']");
  await expect(inbox).toContainText("Paul W. set Shortlist 10 MSP partners to Done");
  await expect(inbox).toContainText("Paul W. commented on Shortlist 10 MSP partners");
  await noSeriousA11y(page);
  await sql("update tasks set status = 'doing' where title = 'Shortlist 10 MSP partners'");
  await sql("delete from task_collaborators");
});

test("OKR-AC-64: tasks have a discussion like objectives and key results: comment, reply, resolve, with Undo", async ({ page }) => {
  const d = await mdrTasks(page, /Paul W\./);
  const row = d.locator('[data-task="Partner kick-off deck"]');
  await row.getByRole("button", { name: /^Discussion · \d+: Partner kick-off deck/ }).click();
  const talk = row.locator("[data-discussion='task']");
  await talk.getByLabel("New comment").fill("@Emma B. can you draft the agenda?");
  await talk.getByRole("button", { name: "Post" }).click();
  await expect(talk).toContainText("can you draft the agenda?");
  await talk.getByRole("button", { name: "Reply" }).click();
  await talk.getByLabel(/Reply to/).fill("Will do by Monday");
  await talk.getByRole("button", { name: "Reply" }).last().click();
  await expect(talk).toContainText("Will do by Monday");
  await talk.getByRole("button", { name: "Resolve" }).click();
  await expect(page.getByText("Thread resolved")).toBeVisible();
  await undo(page, "Thread resolved");
  await expect(talk.getByRole("button", { name: "Resolve" })).toBeVisible();
  await noSeriousA11y(page);
  await page.goto("/northwind/inbox");
  await be(page, /Emma B\./);
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Paul W. mentioned you on Partner kick-off deck");
});

test("OKR-AC-92: a team request still Open after 3 working days reminds the team lead once and shows as overdue", async ({ page, request }) => {
  await sql("update help_requests set reminded_at = null, status = 'open', created_at = ? where text = 'Agree the MDR partner pricing with us'", [Date.now() - 7 * 86_400_000]);
  const call = () => request.get("/api/cron/sync", { headers: { authorization: "Bearer e2e-cron" } });
  expect((await (await call()).json()).helpReminders).toBeGreaterThanOrEqual(1);
  expect((await (await call()).json()).helpReminders).toBe(0);
  const n = await sql<{ name: string }>("select p.name from notifications n join people p on p.id = n.person_id where n.title = 'A help request to Finance has been open for 3 working days'");
  expect(n.map((x) => x.name)).toEqual(["Jonas H."]);
  const d = await mdrTasks(page, /Jonas H\./);
  await expect(d.locator("[data-help='Agree the MDR partner pricing with us']")).toContainText("Overdue");
  await noSeriousA11y(page);
});
