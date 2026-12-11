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
const undo = (page: Page, text: string) => Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click()]);

test("hand an objective over with a note; the new owner is shown; Undo (F2)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("row", { name: /Win our first German partners/ }).click();
  const od = page.getByRole("complementary", { name: "Win our first German partners" });
  await od.getByRole("button", { name: "Hand over" }).click();
  const f = page.locator("[data-handover-form]");
  await f.getByLabel("New owner").selectOption({ label: "Emma B." });
  await f.getByRole("button", { name: "Hand over" }).click();
  await expect(f.getByRole("alert")).toContainText("Add a short note");
  await f.getByLabel("Hand-over note").fill("The Hamburg partner talks are yours now; HanseNet waits for the MDR offer.");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Hand over" }).click();
  await expect(page.getByText("Win our first German partners handed over to Emma B.")).toBeVisible();
  await expect(od).toContainText("Emma B.");
  await undo(page, "handed over to Emma B.");
  await page.reload();
  await expect(page.getByRole("complementary", { name: "Win our first German partners" })).toContainText("Paul W.");
});

test("Submit all includes my health metrics; Undo (F16)", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await be(page, /Paul W\./);
  await page.getByRole("button", { name: /Check in on all/ }).click();
  const h = page.locator("[data-checkin-health] [data-health-row='Partner NPS']");
  await h.getByLabel("Value for Partner NPS").fill("43");
  await page.getByRole("button", { name: "Submit all" }).click();
  await expect(page.getByText(/1 health metrics/)).toBeVisible();
  await undo(page, "1 health metrics");
});

test("alignment search, planning coverage and asks, session capacity, library usage and the review's trend (P3, P11, P14, F17, F11)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=alignment&view=matrix");
  const m = page.locator("[data-alignment]");
  await expect(m).toContainText("Healthy margins");
  await page.getByPlaceholder("Search teams and objectives").fill("German partners");
  await expect(m).toContainText("Win our first German partners");
  await expect(m).not.toContainText("Healthy margins");
  await page.goto("/northwind/execution?tab=planning");
  await expect(page.locator("[data-coverage-strip]")).toBeVisible();
  await expect(page.locator("[data-box='execution.planning.asks']")).toBeVisible();
  await page.goto("/northwind/execution?tab=session");
  await expect(page.locator("[data-box='execution.session.capacity']")).toContainText(/people × \d+ weeks/);
  await page.goto("/northwind/execution?tab=library");
  await expect(page.locator("[data-template-usage]").first()).toContainText(/Not used yet|Used \d+ times/);
  await page.goto("/northwind/reports?tab=review");
  await be(page, /Tor L\./);
  await expect(page.locator("[data-review-trend]").first()).toBeVisible();
  await noSeriousA11y(page);
});

test("planning board: one column per team with its set's state, and a set-state filter (P11)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  const box = page.locator("[data-box='execution.planning']");
  const cols = box.locator("[data-column]");
  expect(await cols.count()).toBeGreaterThan(1);
  await expect(cols.first().locator("[data-set-state]")).toBeVisible();
  await page.getByRole("button", { name: /Filter/ }).click();
  await page.getByRole("combobox", { name: "Set state" }).selectOption("draft");
  await page.keyboard.press("Escape");
  await expect(box.locator("[data-column]:has([data-set-state='draft']) [data-card]").first()).toBeVisible();
  await expect(box.locator("[data-column]:not(:has([data-set-state='draft'])) [data-card]")).toHaveCount(0);
});

test("a person sets their own time zone (any zone, here New York) for reminders, with Undo (F12)", async ({ page }) => {
  await page.goto("/northwind/inbox?tab=settings");
  const f = page.locator("[data-time-zone-form]");
  const zone = f.getByLabel("Time zone");
  await expect(zone).toHaveValue("");
  await zone.selectOption("America/New_York");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Time zone saved")).toBeVisible();
  await page.reload();
  await expect(page.locator("[data-time-zone-form]").getByLabel("Time zone")).toHaveValue("America/New_York");
  await page.locator("[data-time-zone-form]").getByLabel("Time zone").selectOption("");
  await page.locator("[data-time-zone-form]").getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect.poll(async () => { await page.reload(); return page.locator("[data-time-zone-form]").getByLabel("Time zone").inputValue(); }).toBe("America/New_York");
  await noSeriousA11y(page);
});

test("an admin sets OKR hours per person per week; the session's capacity uses it; Undo (P14)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-limits-form]");
  await expect(f.getByLabel(/OKR hours per person/)).toHaveValue("8");
  await f.getByLabel(/OKR hours per person/).fill("12");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Limits and approvals saved")).toBeVisible();
  const p2 = await page.context().newPage();
  await p2.goto("/northwind/execution?tab=session");
  await expect(p2.locator("[data-box='execution.session.capacity']")).toContainText("× 12 hours a week");
  await p2.close();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && (r.request().postData() ?? "").includes("eyJ")), page.locator("[data-toasts] > *", { hasText: "Limits and approvals saved" }).getByRole("button", { name: "Undo" }).click()]);
  await page.reload();
  await expect(page.locator("[data-limits-form]").getByLabel(/OKR hours per person/)).toHaveValue("8");
});
