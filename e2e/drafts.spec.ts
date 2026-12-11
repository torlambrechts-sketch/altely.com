import { test, expect, type Page } from "@playwright/test";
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
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();

test("draft an objective from a goal (rules without an API key), create it with its key results; Undo (F8)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Tor L\./);
  await page.getByRole("button", { name: "New objective" }).click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await f.getByLabel("Draft from a goal or priority").fill("grow our sales pipeline in the Nordics.");
  await f.getByRole("button", { name: "Draft", exact: true }).click();
  await expect(f.locator("[data-drafted='rules']")).toContainText("Qualified pipeline created");
  await expect(f.getByLabel("Title")).toHaveValue("Grow our sales pipeline in the Nordics");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Create objective" }).click();
  await expect(page.getByText("Objective added from a draft: Grow our sales pipeline in the Nordics, with 3 key results")).toBeVisible();
  const drawer = page.getByRole("complementary", { name: "Grow our sales pipeline in the Nordics" });
  await drawer.getByRole("tab", { name: "Key results" }).click();
  await expect(drawer.locator("[data-objective-krs]")).toContainText("Win rate on qualified deals");
  await undo(page, "Objective added from a draft");
  await expect(page.getByText("Grow our sales pipeline in the Nordics")).toHaveCount(0);
});

test("Ask Altely drafts an objective from a free-text goal (F8)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Tor L\./);
  await page.locator("[data-ask-altely]").click();
  await page.locator("[data-ask-input]").fill("grow our sales pipeline in the Nordics");
  const draft = page.locator("[data-ask-draft]");
  await expect(draft).toContainText("Draft an objective: grow our sales pipeline in the Nordics");
  await draft.click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await expect(f.locator("[data-drafted='rules']")).toContainText("Qualified pipeline created");
  await expect(f.getByLabel("Title")).toHaveValue("Grow our sales pipeline in the Nordics");
  await noSeriousA11y(page);
  await page.keyboard.press("Escape");
  await expect(f).toHaveCount(0);
  await expect(page).not.toHaveURL(/draft=/);
});

test("Ask Altely lists the strategic priorities; picking one drafts a company objective for it (F8)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Tor L\./);
  await page.locator("[data-ask-altely]").click();
  await page.locator("[data-ask-input]").fill("priorities");
  await expect(page.locator("[data-ask-item]")).toHaveCount(4);
  await expect(page.locator("[data-ask-draft]")).toHaveCount(0);
  await page.locator("[data-ask-item='Security at the core']").click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await expect(f.locator("[data-drafted]")).toBeVisible();
  await expect(f.getByLabel("Pillar")).toHaveValue(/.+/);
  await noSeriousA11y(page);
});

test("Reports › Review drafts a summary, publishes it; a board viewer sees the published review only (F10/F11, AC24)", async ({ page, browser }) => {
  await page.goto("/northwind/reports?tab=review");
  const box = page.locator("[data-box='reports.review.draft']");
  await box.getByRole("button", { name: "Draft summary" }).click();
  const d = box.locator("[data-review-draft='rules']");
  await expect(d).toContainText("Drafted from this week's check-ins");
  await expect(d.locator("[data-draft-section]")).toHaveCount(3);
  await expect(d.locator("[data-draft-section='atRisk'] li").first()).toBeVisible();
  await noSeriousA11y(page);
  // Publish it (AC24): it shows under Published reviews, and a board viewer sees it but not the live draft.
  await box.getByRole("button", { name: "Publish review" }).click();
  await expect(page.getByText(/Review of .+ published/)).toBeVisible();
  await expect(page.locator("[data-box='reports.review.published'] [data-published-review]")).toHaveCount(1);
  const ben = await (await browser.newContext()).newPage();
  await ben.goto("/northwind/reports?tab=review");
  await ben.getByRole("button", { name: /signed in as/i }).click();
  await ben.getByRole("menuitem", { name: /Ben R\./ }).click();
  await ben.goto("/northwind/reports?tab=review");
  await expect(ben.locator("[data-box='reports.review.published'] [data-published-review]")).toHaveCount(1);
  await expect(ben.locator("[data-box='reports.review.draft']")).toHaveCount(0);
  await ben.context().close();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: "published" }).getByRole("button", { name: "Undo" }).click()]);
  await page.reload();
  await expect(page.locator("[data-box='reports.review.published'] [data-published-review]")).toHaveCount(0);
});

test("session room: others joining show as present; the lead starts a step timer; Undo (F14 live)", async ({ page, browser }) => {
  await page.goto("/northwind/execution?tab=session");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/execution?tab=session");
  const team = await page.getByRole("combobox", { name: "Team", exact: true }).inputValue();
  const other = await (await browser.newContext()).newPage();
  await other.goto("/northwind/execution?tab=session");
  await be(other, /Rui A\./);
  await other.goto(`/northwind/execution?tab=session&team=${team}`);
  const room = page.locator("[data-box='execution.session.room']");
  await expect(room).toContainText("Rui A. viewing", { timeout: 15_000 });
  await room.getByRole("button", { name: "Ideas (15 min)" }).click();
  await expect(room.locator("[data-timer]")).toContainText(/Ideas: 1[45]:\d\d left/);
  await expect(other.locator("[data-box='execution.session.room'] [data-timer]")).toContainText("Ideas:", { timeout: 15_000 });
  await noSeriousA11y(page);
  await undo(page, "Ideas started");
  await expect(room.locator("[data-timer]")).toContainText("No step running", { timeout: 15_000 });
  // P14 roles: the lead names Rui facilitator; Rui can then run steps and takes notes as scribe.
  await room.getByLabel("Facilitator").selectOption({ label: "Rui A." });
  await expect(room.locator("[data-role='facilitator']")).toContainText("Facilitator: Rui A.");
  const oroom = other.locator("[data-box='execution.session.room']");
  await expect(oroom.getByRole("button", { name: "Ideas (15 min)" })).toBeVisible({ timeout: 15_000 });
  await oroom.getByRole("button", { name: "Take notes" }).click();
  await oroom.locator("[data-session-notes]").getByLabel("Session notes").fill("Agreed: one DACH objective, not two.");
  await oroom.locator("[data-session-notes]").getByRole("button", { name: "Save notes" }).click();
  await expect(room.locator("[data-role='scribe']")).toContainText("Scribe: Rui A.", { timeout: 15_000 });
  await expect(room.locator("[data-session-notes]")).toContainText("Agreed: one DACH objective", { timeout: 15_000 });
  await room.getByLabel("Facilitator").selectOption("");
  await expect(room.locator("[data-role='facilitator']")).toContainText("Facilitator: the team lead");
  await other.context().close();
});

test("a review goes Draft → Scheduled → Held → Published; live mode has an agenda timer and a scribe who adds decisions (F10)", async ({ page, browser }) => {
  await page.goto("/northwind/reports?tab=review");
  await be(page, /Tor L\./);
  await page.goto("/northwind/reports?tab=review");
  const box = page.locator("[data-box='reports.review.draft']");
  await box.getByRole("button", { name: "Draft summary" }).click();
  await box.getByRole("button", { name: "Save as draft" }).click();
  await expect(page.getByText("Review saved as a draft")).toBeVisible();
  const rv = page.locator("[data-box='reports.review.published'] article").first();
  await expect(rv.locator("[data-review-state]")).toHaveText("Draft");
  // A board viewer does not see drafts.
  const ben = await (await browser.newContext()).newPage();
  await ben.goto("/northwind/reports?tab=review");
  await be(ben, /Ben R\./);
  await ben.goto("/northwind/reports?tab=review");
  await expect(ben.locator("[data-review='draft']")).toHaveCount(0);
  await ben.context().close();

  await rv.getByRole("button", { name: "Schedule" }).click();
  await expect(rv.getByRole("alert")).toContainText("Pick a date");
  const next = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  await rv.getByLabel("On").fill(next);
  await rv.getByRole("button", { name: "Schedule" }).click();
  await expect(rv.locator("[data-review-state]")).toHaveText("Scheduled");
  await expect(rv).toContainText(`Scheduled for ${next}`);

  await rv.getByRole("button", { name: "Start live review" }).click();
  const live = rv.locator("[data-live-review]");
  await live.locator("[data-agenda] li").first().getByRole("button", { name: /Start/ }).click();
  await expect(live.locator("[data-timer]")).toContainText(/[45]:\d\d left/);
  // The timer is shared: a second screen in the same review shows it too.
  const screen2 = await (await browser.newContext()).newPage();
  await screen2.goto("/northwind/reports?tab=review");
  await be(screen2, /Paul W\./);
  await screen2.goto("/northwind/reports?tab=review");
  const rv2 = screen2.locator("[data-box='reports.review.published'] article").first();
  await rv2.getByRole("button", { name: "Start live review" }).click();
  await expect(rv2.locator("[data-live-review] [data-timer]")).toContainText(/[45]:\d\d left/, { timeout: 15_000 });
  await screen2.context().close();
  await live.getByRole("button", { name: "I'll take notes" }).click();
  await expect(live.locator("[data-scribe]")).toContainText("Scribe: Tor L.");
  const f = live.locator("[data-decision-form]");
  await f.getByLabel("Decision").fill("Pause the Hamburg partner push until March");
  await f.getByLabel("Owner").selectOption({ label: "Paul W." });
  await f.getByLabel("Due").fill(next);
  await f.getByRole("button", { name: "Add decision" }).click();
  const dec = live.locator("[data-decision]", { hasText: "Pause the Hamburg partner push" });
  await expect(dec).toContainText(`Paul W. · due ${next}`);
  await noSeriousA11y(page);
  await dec.getByRole("button", { name: "Open" }).click();
  await expect(live.locator("[data-decision='done']", { hasText: "Pause the Hamburg" })).toBeVisible();
  await undo(page, "Decision updated");
  await expect(live.locator("[data-decision='open']", { hasText: "Pause the Hamburg" })).toBeVisible();

  await rv.getByRole("button", { name: "Mark as held" }).click();
  await expect(rv.locator("[data-review-state]")).toHaveText("Held");
  await rv.getByRole("button", { name: "Publish review" }).click();
  await expect(rv.locator("[data-review-state]")).toHaveText("Published");
  await expect(rv.locator("[data-decision='open']", { hasText: "Pause the Hamburg partner push" })).toBeVisible();
  // Clean up for other specs: undo the publish.
  await undo(page, "Review published");
  await expect(rv.locator("[data-review-state]")).toHaveText("Held");
});
