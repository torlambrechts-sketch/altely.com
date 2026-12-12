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
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).last().getByRole("button", { name: "Undo" }).click();

test("Reports: filter by team, save the report, share it, delete it with Undo; shared reports show in Saved (F11)", async ({ page, request }) => {
  await page.goto("/northwind/reports");
  await page.getByRole("combobox", { name: "Team" }).selectOption({ label: "Security Operations" });
  await expect(page).toHaveURL(/unit=/);
  await page.getByRole("button", { name: "Save report" }).click();
  const f = page.locator("[data-save-report]");
  await f.getByLabel("Name").fill("SOC weekly");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Report “SOC weekly” saved")).toBeVisible();

  await page.goto("/northwind/reports?tab=saved");
  const box = page.locator("[data-box='reports.saved']");
  await expect(box.getByRole("link", { name: "Sales & Marketing this quarter" })).toBeVisible();
  const row = box.getByRole("row", { name: /SOC weekly/ });
  await expect(row).toContainText("Only me");
  await noSeriousA11y(page);
  await row.getByRole("button", { name: "Share" }).click();
  await expect(page.getByText("“SOC weekly” is shared with everyone")).toBeVisible();
  await expect(row).toContainText("Shared");
  // F11: email it every Monday.
  await row.getByRole("button", { name: "Email me weekly" }).click();
  await expect(page.getByText("“SOC weekly” will be emailed to you every Monday")).toBeVisible();
  await expect(row).toContainText("Every Monday");
  await row.getByRole("button", { name: "Delete report: SOC weekly" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Report “SOC weekly” deleted")).toBeVisible();
  await expect(box.getByRole("row", { name: /SOC weekly/ })).toHaveCount(0);
  await undo(page, "SOC weekly");
  await expect(box.getByRole("row", { name: /SOC weekly/ })).toBeVisible();
  await box.getByRole("link", { name: "SOC weekly" }).click();
  await expect(page).toHaveURL(/unit=/);
  await expect(page.getByRole("combobox", { name: "Team" })).toHaveValue(/.+/);
  // The Monday run sends it with its headline numbers (the email also attaches the key results as CSV).
  expect((await (await request.get("/api/cron/reminders?day=1", { headers: { authorization: "Bearer e2e-cron" } })).json()).sent).toBeGreaterThan(0);
  await page.goto("/northwind/inbox");
  await expect(page.getByText("Your report: SOC weekly").first()).toBeVisible();
  await expect(page.getByText(/Average progress: \d+%/).first()).toBeVisible();
});

test("follow an objective, then Undo; the Monday digest lands in the follower's inbox (F12)", async ({ page, request }) => {
  await page.goto("/northwind/execution");
  await page.getByRole("combobox", { name: "Units" }).selectOption({ label: "Northwind Group" });
  await page.getByRole("row", { name: /Grow in DACH/ }).first().click();
  const d = page.getByRole("complementary", { name: "Grow in DACH" });
  await d.getByRole("button", { name: "Follow" }).click();
  await expect(page.getByText("Following “Grow in DACH”: it is in your weekly digest")).toBeVisible();
  await expect(d.getByRole("button", { name: "Following" })).toHaveAttribute("aria-pressed", "true");
  await undo(page, "Following “Grow in DACH”");
  await expect(d.getByRole("button", { name: "Follow" })).toBeVisible();

  const r = await request.get("/api/cron/reminders?day=1", { headers: { authorization: "Bearer e2e-cron" } });
  expect((await r.json()).sent).toBeGreaterThan(0);
  await page.goto("/northwind/inbox");
  await be(page, /Samuel O\./);
  await expect(page.getByText("Your weekly digest").first()).toBeVisible();
  await expect(page.getByText(/Following: Grow in DACH \d+%/).first()).toBeVisible();
});

test("an event on a date shows as a marker on the progress charts of its scope; delete with Undo (F11)", async ({ page }) => {
  await page.goto("/northwind/reports");
  await be(page, /Tor L\./);
  await page.goto("/northwind/reports");
  const box = page.locator("[data-box='reports.annotations']");
  const f = box.locator("[data-annotation-form]");
  await f.getByRole("button", { name: "Add event" }).click();
  await expect(f.getByRole("alert")).toContainText("Pick a date");
  const today = new Date().toISOString().slice(0, 10);
  await f.getByLabel("Date").fill(today);
  await f.getByLabel("Event").fill("Price change");
  await f.getByLabel("Shows for").selectOption({ label: "Sales & Marketing" });
  await f.getByRole("button", { name: "Add event" }).click();
  await expect(box.locator("[data-annotation='Price change']")).toContainText("Sales & Marketing");
  await noSeriousA11y(page);
  // A key result of a team under Sales & Marketing shows it; one in Security Operations does not.
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("row", { name: /Hamburg partners signed/ }).click();
  await expect(page.getByRole("complementary").locator("[data-trend]")).toContainText("Event: Price change");
  await page.keyboard.press("Escape");
  await page.goto("/northwind/reports");
  await box.getByRole("button", { name: "Delete: Price change" }).click();
  // Every delete asks first (components.md).
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(box.locator("[data-annotation='Price change']")).toHaveCount(0);
  await undo(page, "Price change");
  await expect(box.locator("[data-annotation='Price change']")).toBeVisible();
  await box.getByRole("button", { name: "Delete: Price change" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(box.locator("[data-annotation='Price change']")).toHaveCount(0);
});

test("an admin shares the board pack by an anonymous link that stops on a date; revoke with Undo (F13)", async ({ page, browser }) => {
  await page.goto("/northwind/reports?tab=board");
  await be(page, /Tor L\./);
  await page.goto("/northwind/reports?tab=board");
  const box = page.locator("[data-box='reports.board.share']");
  const f = box.locator("[data-share-form]");
  await f.getByRole("button", { name: "Create link" }).click();
  await expect(f.getByRole("alert")).toContainText("Pick the date");
  const until = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  await f.getByLabel("Works until").fill(until);
  await f.getByLabel("For").fill("Supervisory board");
  await f.getByRole("button", { name: "Create link" }).click();
  await expect(page.getByText(`Share link created; it works until ${until}`)).toBeVisible();
  const url = await box.locator("[data-share-url] input").inputValue();
  expect(url).toMatch(/\/share\/[\w-]{20,}$/);
  await expect(box.getByRole("row", { name: /Supervisory board/ })).toContainText(`Until ${until}`);
  await noSeriousA11y(page);

  const anon = await (await browser.newContext()).newPage();
  await anon.goto(new URL(url).pathname);
  await expect(anon.locator("[data-shared-board]")).toContainText("board pack · shared read-only until");
  await expect(anon.locator("[data-box='reports.review.objectives']")).toBeVisible();
  await noSeriousA11y(anon);
  await box.getByRole("button", { name: "Revoke: Supervisory board" }).click();
  await expect(page.getByText("Share link revoked")).toBeVisible();
  await anon.reload();
  await expect(anon.locator("[data-share-gone]")).toBeAttached();
  await expect(anon.getByText("This link no longer works")).toBeVisible();
  await undo(page, "Share link revoked");
  await anon.reload();
  await expect(anon.locator("[data-shared-board]")).toBeVisible();
  await anon.context().close();
  // Clean up: revoke it for good.
  await box.getByRole("button", { name: "Revoke: Supervisory board" }).click();
});
