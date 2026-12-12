import { test, expect, type Page, type Browser } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore, drawerTab } from "./drawer";
import { sql } from "./db";

// Acceptance criteria that had no test under their own ID (OKR spec). This file runs first (alphabetical): every test puts the
// demo data back as it found it — through Undo where the UI has it, else with raw SQL (e2e/db.ts) — so later specs see the seed.

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const toastUndo = (page: Page, text: string | RegExp) => page.locator("[data-toasts] > *", { hasText: text }).last().getByRole("button", { name: "Undo" });
const one = async <T = Record<string, unknown>>(q: string, args: (string | number | null)[] = []) => (await sql<T>(q, args))[0]!;
const objId = async (title: string) => (await one<{ id: string }>("select id from objectives where title = ? and deleted_at is null", [title])).id;
const krId = async (title: string) => (await one<{ id: string }>("select id from key_results where title = ? and deleted_at is null", [title])).id;
const CRON = { headers: { authorization: "Bearer e2e-cron" } };
const DAY = 86_400_000;
/** The Monday (YYYY-MM-DD, UTC) of the week `n` weeks from now; matches lib/domain/okr weekOf. */
const monday = (n = 0) => { const d = new Date(); const back = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - back * DAY + n * 7 * DAY).toISOString().slice(0, 10); };

// Notifications and job events made during a test are removed afterwards (the inbox spec counts unread items).
let t0 = 0;
test.beforeEach(() => { t0 = Date.now() - 1000; });
test.afterEach(async () => { await sql("delete from notifications where created_at >= ?", [t0]); });

/** The daily job also syncs connected key results; take its sync check-ins back so later specs see the seed. */
async function runSyncJob(request: import("@playwright/test").APIRequestContext) {
  const sources = await sql<{ id: string; key_result_id: string; last_value: number | null; last_at: number | null; last_error: string; last_ok_at: number | null; updated_at: number }>("select id, key_result_id, last_value, last_at, last_error, last_ok_at, updated_at from kr_sources");
  const since = Date.now() - 1000;
  const r = await request.get("/api/cron/sync", CRON);
  expect(r.status()).toBe(200);
  const body = await r.json();
  for (const s of sources) {
    const cis = await sql<{ id: string }>("select id from check_ins where key_result_id = ? and created_at >= ?", [s.key_result_id, since]);
    for (const c of cis) { await sql("delete from events where entity_id = ?", [c.id]); await sql("delete from check_ins where id = ?", [c.id]); }
    await sql("update kr_sources set last_value = ?, last_at = ?, last_error = ?, last_ok_at = ?, updated_at = ? where id = ?", [s.last_value, s.last_at, s.last_error, s.last_ok_at, s.updated_at, s.id]);
  }
  await sql("delete from events where source = 'sync' and created_at >= ?", [since]);
  return body as { closed: number; purged: number };
}

test("OKR-AC-01: an admin publishes the whole cycle: it becomes Active, every approved OKR is Published and each owner is told", async ({ page }) => {
  const next = await one<{ id: string; label: string }>("select id, label from periods where state = 'next' and annual = 0");
  const was = await sql<{ id: string; approval: string; approved_by: string }>("select id, approval, approved_by from objectives where period_id = ? and deleted_at is null", [next.id]);
  const snaps = (await one<{ n: number }>("select count(*) n from period_snapshots where period_id = ?", [next.id])).n;
  const states = await sql<{ id: string; state: string }>("select id, state from periods");
  // Every objective of the next period approved (the approvals themselves are covered by planning.spec).
  await sql("update objectives set approval = 'approved' where period_id = ? and deleted_at is null and approval != 'published'", [next.id]);
  try {
    await page.goto("/northwind/execution?tab=planning");
    await be(page, /Tor L\./);
    await page.goto("/northwind/execution?tab=planning");
    const board = page.locator("[data-box='execution.planning']");
    await expect(board.locator("[data-card-state='approved']")).toHaveCount(was.length);
    await noSeriousA11y(page);
    await page.getByRole("button", { name: "Publish cycle" }).click();
    await expect(page.getByText(`${next.label} published: ${was.length} objectives, now the active cycle`)).toBeVisible();
    await expect.poll(async () => (await sql("select id from objectives where period_id = ? and deleted_at is null and approval != 'published'", [next.id])).length).toBe(0);

    // State Active: the period is current now, the running one moved to Closing.
    const other = await page.context().newPage();
    await other.goto("/northwind/settings/organization?tab=periods");
    const periods = other.locator("[data-box='org-periods']");
    await expect(periods.getByRole("row", { name: new RegExp(`${next.label}.*current`) })).toBeVisible();
    await expect(periods.getByRole("row", { name: /Q2 FY27.*Closing/i })).toBeVisible();
    // Each owner is told: Paul owns "Open our Hamburg office".
    await be(other, /Paul W\./);
    await other.goto("/northwind/inbox");
    await expect(other.locator("[data-box='inbox.list']")).toContainText(`${next.label} is published and active: your OKRs are live`);
    await be(other, /Tor L\./);
    await other.close();

    await toastUndo(page, "now the active cycle").click();
    await expect(board.locator("[data-card-state='approved']")).toHaveCount(was.length);
    await expect.poll(async () => (await one<{ state: string }>("select state from periods where id = ?", [next.id])).state).toBe("next");
    expect((await one<{ n: number }>("select count(*) n from period_snapshots where period_id = ?", [next.id])).n).toBe(snaps);
  } finally {
    for (const o of was) await sql("update objectives set approval = ?, approved_by = ? where id = ?", [o.approval, o.approved_by, o.id]);
    for (const p of states) await sql("update periods set state = ? where id = ?", [p.state, p.id]);
    await sql("delete from period_snapshots where created_at >= ?", [t0]);
  }
});

test("OKR-AC-03: a key result with no linked initiative or priority keeps its objective in Draft", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Paul W\./);
  await page.locator("[data-card='Open our Hamburg office']").click();
  const d = page.getByRole("complementary", { name: "Open our Hamburg office" });
  await expect(d.locator("[data-approval-state='draft']")).toBeVisible();
  // Its key result has an initiative; the objective has no strategic priority. A new key result has neither.
  await expect(d.locator("[data-approval-blockers]")).not.toContainText("link each key result to an initiative");
  await d.getByRole("button", { name: "Add key result" }).click();
  const kf = page.locator("[data-side-form]:has([data-kr-form])");
  await kf.getByLabel("Title").fill("Hamburg desks booked");
  await kf.getByLabel("Owner").selectOption({ label: "Paul W." });
  await kf.getByLabel("Target").fill("12");
  await kf.getByRole("button", { name: "Add key result" }).click();
  await expect(page.getByText("Key result added: Hamburg desks booked")).toBeVisible();
  await expect(d.locator("[data-approval-blockers]")).toContainText("Can't send to review: link each key result to an initiative, or link the objective to a pillar.");
  await expect(d.getByRole("button", { name: "Send to review" })).toBeDisabled();
  await expect(d.locator("[data-approval-state='draft']")).toBeVisible();
  await noSeriousA11y(page);
  await toastUndo(page, "Key result added: Hamburg desks booked").click();
  await expect(d.locator("[data-approval-blockers]")).not.toContainText("link each key result to an initiative");
  await expect.poll(async () => (await sql("select id from key_results where title = 'Hamburg desks booked' and deleted_at is null")).length).toBe(0);
});

test("OKR-AC-04: the first check-in locks the baseline, shown with a lock icon and the date", async ({ page }) => {
  const obj = await objId("Win our first German partners");
  const title = "Hamburg events held";
  try {
    await page.goto("/northwind/execution?scope=all");
    await be(page, /Paul W\./);
    await page.goto(`/northwind/execution?scope=all&open=obj:${obj}`);
    const od = page.getByRole("complementary", { name: "Win our first German partners" });
    await od.getByRole("button", { name: "Add key result" }).click();
    const kf = page.locator("[data-side-form]:has([data-kr-form])");
    await kf.getByLabel("Title").fill(title);
    await kf.getByLabel("Owner").selectOption({ label: "Paul W." });
    await kf.getByLabel("Target").fill("4");
    await kf.getByRole("button", { name: "Add key result" }).click();
    await expect(page.getByText(`Key result added: ${title}`)).toBeVisible();

    await page.goto(`/northwind/execution?scope=all&open=kr:${await krId(title)}`);
    const kd = page.getByRole("complementary", { name: title });
    // No check-in yet: the start value can be edited.
    await drawerMore(kd);
    await kd.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(kf.getByLabel("Start")).toBeEnabled();
    await expect(kf.locator("[data-baseline-locked]")).toHaveCount(0);
    await kf.getByRole("button", { name: "Cancel" }).click();

    await kd.getByRole("button", { name: "Check in" }).click();
    const form = kd.locator("[data-checkin-form]");
    await form.getByLabel(/Value/).fill("1");
    await form.getByLabel("Confidence").selectOption("8");
    await form.getByRole("button", { name: "Save check-in" }).click();
    await expect(page.getByText(`Checked in on ${title}`)).toBeVisible();

    const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
    await drawerTab(kd, "overview");
    const base = kd.locator("[data-baseline]");
    await expect(base).toContainText("locked since the first check-in");
    await expect(base.locator("svg")).toHaveCount(1);
    await drawerMore(kd);
    await kd.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(kf.getByLabel("Start")).toBeDisabled();
    await expect(kf.locator("[data-baseline-locked]")).toContainText("Start locked since");
    await expect(kf.locator("[data-baseline-locked] svg")).toHaveCount(1);
    await expect(kf.locator("[data-baseline-locked]")).toContainText(today.split(" ")[0]!);
    await noSeriousA11y(page);
  } finally {
    const ks = await sql<{ id: string }>("select id from key_results where title = ?", [title]);
    for (const k of ks) {
      for (const c of await sql<{ id: string }>("select id from check_ins where key_result_id = ?", [k.id])) await sql("delete from events where entity_id = ?", [c.id]);
      await sql("delete from check_ins where key_result_id = ?", [k.id]);
      await sql("delete from kr_contributors where key_result_id = ?", [k.id]);
      await sql("delete from events where entity_id = ?", [k.id]);
      await sql("delete from key_results where id = ?", [k.id]);
    }
  }
});

test("OKR-AC-08: an override needs a reason, marks the status chip, and clears at the next check-in", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.goto(`/northwind/home?tab=me&open=kr:${await krId("Hamburg partners signed")}`);
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawer.getByRole("button", { name: "Check in" }).click();
  const form = drawer.locator("[data-checkin-form]");
  await form.getByLabel(/Value/).fill("0");
  await form.getByLabel("Confidence").selectOption("6");
  await expect(form.getByLabel("Status")).toContainText("Calculated: Off track");
  await form.getByLabel("Status").selectOption("at_risk");
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(form.getByRole("alert")).toContainText("Say why you override");
  await form.getByLabel("Why override the calculated status?").fill("Two partners sign next week");
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Checked in on Hamburg partners signed")).toBeVisible();
  await expect(drawer.locator("[data-drawer-meta] [data-override]")).toContainText("At risk · override");

  // The next check-in, without setting the status again, goes back to the calculated status.
  await drawer.getByRole("button", { name: /Check in|check-in/ }).first().click();
  const again = drawer.locator("[data-checkin-form]");
  await again.getByLabel(/Value/).fill("0");
  await again.getByLabel("Confidence").selectOption("6");
  await again.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.locator("[data-toasts] > *", { hasText: "Checked in on Hamburg partners signed" })).toHaveCount(2);
  await expect(drawer.locator("[data-drawer-meta] [data-override]")).toHaveCount(0);
  await expect(drawer.locator("[data-drawer-meta]")).toContainText("Off track");

  await toastUndo(page, "Checked in on Hamburg partners signed").click();
  await expect(drawer.locator("[data-drawer-meta] [data-override]")).toContainText("At risk · override");
  await toastUndo(page, "Checked in on Hamburg partners signed").click();
  await expect(drawer.locator("[data-drawer-meta] [data-override]")).toHaveCount(0);
  await expect.poll(async () => (await sql("select id from check_ins where created_at >= ? and key_result_id = ?", [t0, await krId("Hamburg partners signed")])).length).toBe(0);
});

test("OKR-AC-09: a confidence drop of 3+ points in a week gives the team lead an in-app alert", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Emma B\./);
  await page.goto(`/northwind/home?tab=me&open=kr:${await krId("Partner pipeline")}`);
  const d = page.getByRole("complementary", { name: "Partner pipeline" });
  await d.getByRole("button", { name: /check-in|Check in/ }).first().click();
  const f = d.locator("[data-checkin-form]");
  await f.getByLabel("Confidence").selectOption("2");
  await f.getByRole("button", { name: "Save check-in" }).click();
  await expect(page.getByText("Checked in on Partner pipeline")).toBeVisible();
  await expect(d.locator("[data-drawer-meta]")).toContainText("Confidence drop");

  // Paul leads the team that owns Partner pipeline.
  const lead = await page.context().newPage();
  await lead.goto("/northwind/inbox");
  await be(lead, /Paul W\./);
  await lead.goto("/northwind/inbox");
  const item = lead.locator("[data-box='inbox.list']");
  await expect(item).toContainText("Confidence dropped on Partner pipeline (6 → 2)");
  await expect(item.locator("[data-unread]").filter({ hasText: "Confidence dropped on Partner pipeline" })).toHaveCount(1);
  await noSeriousA11y(lead);
  await be(lead, /Emma B\./);
  await lead.close();

  await toastUndo(page, "Checked in on Partner pipeline").click();
  await expect(d.locator("[data-drawer-meta]")).not.toContainText("Confidence drop");
});
