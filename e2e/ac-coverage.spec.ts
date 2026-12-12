import { test, expect, type Page } from "@playwright/test";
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
  await expect(async () => {
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /signed in as/i }).click({ timeout: 2_000 });
    await page.getByRole("menuitem", { name: who }).click({ timeout: 2_000 });
    await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 20_000 });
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
    expect((await one<{ n: number }>("select count(*) n from period_snapshots where period_id = ? and kind = 'start'", [next.id])).n).toBe(snaps + 1);

    // State Active: the period is current now, the running one moved to Closing.
    await page.goto("/northwind/settings/organization?tab=periods");
    const periods = page.locator("[data-box='org-periods']");
    await expect(periods.getByRole("row", { name: new RegExp(`${next.label}.*current`) })).toBeVisible();
    await expect(periods.getByRole("row", { name: /Q2 FY27.*Closing/i })).toBeVisible();
    // Each owner is told: Paul owns "Open our Hamburg office", Marta "Make DACH our second home market".
    for (const who of [/Paul W\./, /Marta O\./]) {
      await be(page, who);
      await page.goto("/northwind/inbox");
      await expect(page.locator("[data-box='inbox.list']")).toContainText(`${next.label} is published and active: your OKRs are live`);
    }
    // (Undo of a publish is proven in planning.spec; here the data is put back below.)
  } finally {
    for (const o of was) await sql("update objectives set approval = ?, approved_by = ? where id = ?", [o.approval, o.approved_by, o.id]);
    for (const p of states) await sql("update periods set state = ? where id = ?", [p.state, p.id]);
    await sql("delete from period_snapshots where created_at >= ?", [t0]);
    await sql("delete from events where created_at >= ? and entity_type in ('period', 'objective', 'period_snapshot')", [t0]);
  }
});

test("OKR-AC-03: a key result with no linked initiative or priority keeps its objective in Draft", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Paul W\./);
  await page.goto(`/northwind/execution?tab=planning&open=obj:${await objId("Open our Hamburg office")}`);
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
  await toastUndo(page, "Key result added: Hamburg desks booked").click();
  await expect(d.locator("[data-approval-blockers]")).not.toContainText("link each key result to an initiative");
  await noSeriousA11y(page);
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

  await toastUndo(page, "Checked in on Partner pipeline").click();
  await expect(d.locator("[data-drawer-meta]")).not.toContainText("Confidence drop");

  // Paul leads the team that owns Partner pipeline.
  const lead = await page.context().newPage();
  await lead.goto("/northwind/inbox");
  await be(lead, /Paul W\./);
  await lead.goto("/northwind/inbox");
  const item = lead.locator("[data-box='inbox.list']");
  await expect(item).toContainText("Confidence dropped on Partner pipeline (6 → 2)");
  await expect(item.locator("[data-unread]").filter({ hasText: "Confidence dropped on Partner pipeline" })).toHaveCount(1);
  await noSeriousA11y(lead);
  await lead.close();
});

const WHEN = /\d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}/;

test("OKR-AC-14: Compare two dates lists every changed value, status and OKR with before, after, actor and time", async ({ page }) => {
  await page.goto("/northwind/reports?tab=compare");
  await be(page, /Tor L\./);
  const krs = page.locator("[data-box='reports.compare.krs']");
  const row = krs.getByRole("row", { name: /Hamburg partners signed/ });
  // Value and status before and after, and who checked in last, when.
  await expect(row.locator("[data-compare-from]")).not.toBeEmpty();
  await expect(row.locator("[data-compare-to]")).not.toBeEmpty();
  await expect(row.locator("[data-compare-by]")).toHaveText(WHEN);
  await expect(row.locator("[data-compare-by]")).toContainText(/[A-Z][a-z]+ [A-Z]\./);
  // Changes to the OKRs in between: before → after, with the actor and the time.
  const changes = page.locator("[data-box='reports.compare.changes']");
  const target = changes.getByRole("listitem").filter({ hasText: "4 → 3" });
  await expect(target).toContainText("Paul W.");
  await expect(target).toContainText(WHEN);
  const owner = changes.getByRole("listitem").filter({ hasText: "Emma B. → Paul W." });
  await expect(owner).toContainText("Tor L.");
  await expect(owner).toContainText(WHEN);
  await noSeriousA11y(page);
});

test("OKR-AC-18: a missed Friday gets a Monday reminder; after a second miss the team lead is told", async ({ page, request }) => {
  // Partner pipeline (Emma B., lead Paul W.) misses the last two check-in weeks; the reminder job runs as on Monday.
  const kr = await krId("Partner pipeline");
  const weeks = [monday(-1), monday(-2)];
  const moved = await sql<{ id: string; week: string }>(`select id, week from check_ins where key_result_id = ? and week in (?, ?)`, [kr, ...weeks]);
  for (const c of moved) await sql("update check_ins set week = '2000-01-03' where id = ?", [c.id]);
  // The demo seed stamps its key results with the time it ran; a key result counts as missed only for weeks after it was made.
  const made = (await one<{ created_at: number }>("select created_at from key_results where id = ?", [kr])).created_at;
  await sql("update key_results set created_at = ? where id = ?", [Date.now() - 60 * DAY, kr]);
  try {
    try {
      expect((await request.get("/api/cron/reminders?day=1")).status()).toBe(401);
      const r = await request.get("/api/cron/reminders?day=1", CRON);
      expect(r.status()).toBe(200);
      expect((await r.json()).sent).toBeGreaterThan(0);
    } finally {
      for (const c of moved) await sql("update check_ins set week = ? where id = ?", [c.week, c.id]);
    }
    await page.goto("/northwind/inbox");
    await be(page, /Emma B\./);
    await page.goto("/northwind/inbox");
    await expect(page.locator("[data-box='inbox.list']")).toContainText("You missed last week's check-in on Partner pipeline");
    await noSeriousA11y(page);
    await be(page, /Paul W\./);
    await page.goto("/northwind/inbox");
    await expect(page.locator("[data-box='inbox.list']")).toContainText("Partner pipeline: two check-ins missed in a row");
    // Only one miss: the owner is reminded, the lead is not told.
    const once = await sql<{ id: string; week: string }>(`select id, week from check_ins where key_result_id = ? and week = ?`, [kr, monday(-1)]);
    await sql("delete from notifications where created_at >= ?", [t0]);
    for (const c of once) await sql("update check_ins set week = '2000-01-03' where id = ?", [c.id]);
    try {
      await request.get("/api/cron/reminders?day=1", CRON);
    } finally {
      for (const c of once) await sql("update check_ins set week = ? where id = ?", [c.week, c.id]);
    }
    const titles = (await sql<{ title: string }>("select title from notifications where created_at >= ?", [t0])).map((n) => n.title);
    expect(titles).toContain("You missed last week's check-in on Partner pipeline");
    expect(titles).not.toContain("Partner pipeline: two check-ins missed in a row");
  } finally {
    await sql("update key_results set created_at = ? where id = ?", [made, kr]);
  }
});

test("OKR-AC-19: two people on the same objective each see the other's avatar in the side window within 2 seconds", async ({ page, browser }) => {
  const id = await objId("A faster, calmer SOC");
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Samuel O\./);
  const other = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  await other.goto("/northwind/execution?scope=all");
  await be(other, /Rui A\./);
  await page.goto(`/northwind/execution?scope=all&open=obj:${id}`);
  const mine = page.getByRole("complementary", { name: "A faster, calmer SOC" });
  await expect(mine).toBeVisible();
  await other.goto(`/northwind/execution?scope=all&open=obj:${id}`);
  const theirs = other.getByRole("complementary", { name: "A faster, calmer SOC" });
  await expect(theirs).toBeVisible();
  // The heartbeat runs every 2 seconds: both see each other within that (plus a little time to draw).
  await Promise.all([
    expect(mine.locator("[data-presence]")).toContainText("Rui A. viewing", { timeout: 2_500 }),
    expect(theirs.locator("[data-presence]")).toContainText("Samuel O. viewing", { timeout: 2_500 }),
  ]);
  await expect(mine.locator("[data-presence]")).toHaveAttribute("aria-label", "Also here: Rui A.");
  await noSeriousA11y(page);
  await other.context().close();
});

test("OKR-AC-21: the owner declines a suggested title; the suggester is told and the decision is logged", async ({ page }) => {
  const SOC = "A faster, calmer SOC";
  const id = await objId(SOC);
  try {
    await page.goto("/northwind/execution?scope=all");
    await be(page, /Emma B\./);
    await page.goto(`/northwind/execution?scope=all&open=obj:${id}`);
    const d = page.getByRole("complementary", { name: SOC });
    await drawerMore(d);
    await expect(d.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
    await d.getByRole("button", { name: "Suggest a title" }).click();
    const f = page.locator("[data-suggest-form]");
    await f.getByLabel("New title").fill("SOC, but calmer");
    await f.getByRole("button", { name: "Send suggestion" }).click();
    await expect(page.getByText(`Suggestion sent for ${SOC}`)).toBeVisible();

    await be(page, /Samuel O\./);
    await page.goto("/northwind/inbox");
    await expect(page.locator("[data-box='inbox.list']")).toContainText("Emma B. suggests renaming A faster, calmer SOC to “SOC, but calmer”");
    await page.goto(`/northwind/execution?scope=all&open=obj:${id}`);
    const s = d.locator("[data-suggestion]", { hasText: "SOC, but calmer" });
    await expect(s.getByRole("button", { name: "Accept" })).toBeVisible();
    await noSeriousA11y(page);
    await s.getByRole("button", { name: "Decline" }).click();
    await expect(page.getByText("Declined “SOC, but calmer”")).toBeVisible();
    await expect(d.locator("[data-suggestion='declined']", { hasText: "SOC, but calmer" })).toBeVisible();
    await expect(page.getByRole("complementary", { name: SOC })).toBeVisible();

    // Logged: who decided, pending → declined.
    const sid = (await one<{ id: string }>("select id from suggestions where value = 'SOC, but calmer'")).id;
    const ev = await one<{ actor_id: string; before: string; after: string }>("select actor_id, before, after from events where entity_type = 'suggestion' and entity_id = ? and field = 'status'", [sid]);
    expect(ev.actor_id).toBe((await one<{ id: string }>("select id from people where name = 'Samuel O.'")).id);
    expect([JSON.parse(ev.before), JSON.parse(ev.after)]).toEqual(["pending", "declined"]);

    await be(page, /Emma B\./);
    await page.goto("/northwind/inbox");
    await expect(page.locator("[data-box='inbox.list']")).toContainText("Samuel O. declined your suggestion “SOC, but calmer”");
  } finally {
    for (const s of await sql<{ id: string }>("select id from suggestions where value = 'SOC, but calmer'")) {
      await sql("delete from events where entity_id = ?", [s.id]);
      await sql("delete from suggestions where id = ?", [s.id]);
    }
  }
});

test("OKR-AC-47: the daily job moves a period to Closing; the period's history shows Altely, the job and the state before and after", async ({ page, request }) => {
  const q = await one<{ id: string; label: string; weeks: number }>("select id, label, weeks from periods where state = 'current' and annual = 0");
  // The period is over: one week long, started weeks ago.
  await sql("update periods set weeks = 1 where id = ?", [q.id]);
  try {
    expect((await runSyncJob(request)).closed).toBe(1);
    expect((await one<{ state: string }>("select state from periods where id = ?", [q.id])).state).toBe("closing");
    const ev = await one<{ actor_id: string | null; source: string; before: string; after: string }>("select actor_id, source, before, after from events where entity_type = 'period' and entity_id = ? and created_at >= ?", [q.id, t0]);
    expect(ev).toMatchObject({ actor_id: null, source: "job" });
    expect([JSON.parse(ev.before), JSON.parse(ev.after)]).toEqual(["current", "closing"]);

    await page.goto("/northwind/settings/okrs");
    await be(page, /Tor L\./);
    await page.goto("/northwind/settings/okrs?tab=cycle");
    const item = page.locator("[data-box='cycle-history']").getByRole("listitem").first();
    await expect(item).toHaveText(new RegExp(`^Altely\\s*changed the state of ${q.label}`));
    await expect(item).toContainText("current → Closing");
    await expect(item).toContainText("automatic");
    await noSeriousA11y(page);
  } finally {
    await sql("update periods set weeks = ?, state = 'current' where id = ?", [q.weeks, q.id]);
    await sql("delete from events where entity_type = 'period' and entity_id = ? and created_at >= ?", [q.id, t0]);
  }
});

test("OKR-AC-48: the trash purge after 30 days logs Altely with the objective's title, unit and period", async ({ page, request }) => {
  const title = "Hamburg pop-up store";
  try {
    await page.goto("/northwind/execution");
    await be(page, /Paul W\./);
    await page.getByRole("button", { name: "New objective" }).click();
    const of = page.locator("[data-side-form]:has([data-objective-form])");
    await of.getByLabel("Team").selectOption({ label: "Northwind Germany GmbH" });
    await of.getByLabel("Title").fill(title);
    await of.getByLabel("Supports").selectOption({ index: 1 });
    await of.getByRole("button", { name: "Create objective" }).click();
    await expect(page.getByText(`Objective added: ${title}`)).toBeVisible();
    const d = page.getByRole("complementary", { name: title });
    await drawerMore(d);
    await d.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText(`Deleted ${title}`)).toBeVisible();

    const o = await one<{ id: string; unit_id: string; period_id: string }>("select id, unit_id, period_id from objectives where title = ? and deleted_at is not null", [title]);
    await sql("update objectives set deleted_at = ? where id = ?", [Date.now() - 31 * DAY, o.id]);
    expect((await runSyncJob(request)).purged).toBeGreaterThanOrEqual(1);
    expect(await sql("select id from objectives where id = ?", [o.id])).toHaveLength(0);
    const ev = await one<{ actor_id: string | null; source: string; before: string }>("select actor_id, source, before from events where entity_id = ? and field = 'purged'", [o.id]);
    expect(ev).toMatchObject({ actor_id: null, source: "job" });
    expect(JSON.parse(ev.before)).toMatchObject({ title, unitId: o.unit_id, periodId: o.period_id });

    await be(page, /Tor L\./);
    await page.goto("/northwind/settings/okrs?tab=cycle");
    const item = page.locator("[data-box='cycle-history']").getByRole("listitem").filter({ hasText: title });
    await expect(item).toHaveText(new RegExp(`^Altely\\s*removed “${title}” from the trash after 30 days`));
    await expect(item).toContainText("automatic");
    await noSeriousA11y(page);
  } finally {
    for (const o of await sql<{ id: string }>("select id from objectives where title = ?", [title])) {
      await sql("delete from objectives where id = ?", [o.id]);
    }
    await sql("delete from events where note = ? or (entity_type = 'objective' and after like ?)", [title, `%${title}%`]);
    await sql("delete from events where created_at >= ? and entity_id not in (select id from objectives) and entity_type = 'objective'", [t0]);
  }
});

test("OKR-AC-52: starting the next period stores a close snapshot of the old one and a start snapshot of the new one", async ({ page }) => {
  const [old, nxt] = [await one<{ id: string; label: string }>("select id, label from periods where state = 'current' and annual = 0"), await one<{ id: string; label: string }>("select id, label from periods where state = 'next' and annual = 0")];
  const states = await sql<{ id: string; state: string }>("select id, state from periods");
  const snaps = async (periodId: string, kind: string) => sql<{ items: string; created_by: string | null }>("select items, created_by from period_snapshots where period_id = ? and kind = ? and created_at >= ?", [periodId, kind, t0]);
  try {
    await page.goto("/northwind/settings/organization?tab=periods");
    await be(page, /Tor L\./);
    await page.goto("/northwind/settings/organization?tab=periods");
    const table = page.locator("[data-box='org-periods']");
    await page.getByRole("button", { name: "Start next period" }).click();
    await page.getByRole("dialog").getByRole("button", { name: `Start ${nxt.label} anyway` }).click();
    await expect(table.getByRole("row", { name: new RegExp(`${nxt.label}.*current`) })).toBeVisible();

    const [close] = await snaps(old.id, "close");
    const [start] = await snaps(nxt.id, "start");
    expect(close && start).toBeTruthy();
    const objs = (await sql<{ id: string }>("select id from objectives where period_id = ? and deleted_at is null", [old.id])).map((o) => o.id);
    const items = JSON.parse(close!.items) as { objectiveId: string; ownerId: string | null; approval: string; krs: { target: number; startValue: number; weight: number; ownerId: string | null }[] }[];
    expect(items.map((i) => i.objectiveId).sort()).toEqual(objs.sort());
    const k = items.flatMap((i) => i.krs)[0]!;
    expect(Object.keys(k)).toEqual(expect.arrayContaining(["ownerId", "target", "startValue", "weight"]));
    expect(items[0]).toHaveProperty("approval");
    expect(JSON.parse(start!.items).length).toBe((await sql("select id from objectives where period_id = ? and deleted_at is null", [nxt.id])).length);

    // Undo takes the step back, snapshots included.
    await toastUndo(page, nxt.label).click();
    await expect(table.getByRole("row", { name: new RegExp(`${old.label}.*current`) })).toBeVisible();
    await expect.poll(async () => (await snaps(old.id, "close")).length + (await snaps(nxt.id, "start")).length).toBe(0);
    await noSeriousA11y(page);
  } finally {
    for (const p of states) await sql("update periods set state = ? where id = ?", [p.state, p.id]);
    await sql("delete from period_snapshots where created_at >= ?", [t0]);
    await sql("delete from periods where created_at >= ?", [t0]);
  }
});
