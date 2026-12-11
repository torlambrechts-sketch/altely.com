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

test("cycle settings: check-in day and next period length, the .ics calendar follows; Undo (F1)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-cycle-form]");
  await expect(f).toContainText("Q3 FY27: 13 weeks");
  await expect(f.getByLabel("Check-in day")).toHaveValue("5");
  await noSeriousA11y(page);
  await f.getByLabel("Check-in day").selectOption("4");
  await f.getByLabel("Length of Q3 FY27 (weeks)").fill("30");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("A period is 4 to 26 weeks.")).toBeVisible();
  // F1: the admin sets the next period's start date; a Tuesday is refused.
  const start = f.getByLabel("Q3 FY27 starts on (a Monday)");
  const was = await start.inputValue();
  const tue = new Date(Date.parse(`${was}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  await f.getByLabel("Length of Q3 FY27 (weeks)").fill("6");
  await start.fill(tue);
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Periods start on a Monday.")).toBeVisible();
  await start.fill(was);
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cycle settings saved")).toBeVisible();
  await expect(f).toContainText("Q3 FY27: 6 weeks");

  const ics = await (await page.request.get("/northwind/calendar.ics")).text();
  expect(ics).toContain("BEGIN:VCALENDAR");
  expect(ics).toContain("SUMMARY:OKR check-in: Q3 FY27");
  expect(ics).toContain("RRULE:FREQ=WEEKLY;COUNT=6");
  // Thursdays: every DTSTART of a check-in falls on weekday 4.
  const starts = [...ics.matchAll(/DTSTART;VALUE=DATE:(\d{8})\r\nDTEND;VALUE=DATE:\d{8}\r\nSUMMARY:OKR check-in/g)].map((m) => new Date(`${m[1]!.slice(0, 4)}-${m[1]!.slice(4, 6)}-${m[1]!.slice(6)}T00:00:00Z`).getUTCDay());
  expect(starts).toEqual([4, 4]);

  await page.locator("[data-toasts] > *", { hasText: "Cycle settings saved" }).getByRole("button", { name: "Undo" }).click();
  await expect(f).toContainText("Q3 FY27: 13 weeks");
  await expect(f.getByLabel("Check-in day")).toHaveValue("5");
});

test("an objective added weeks into the period is flagged added late; members cannot change the cycle", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Tor L\./);
  await page.getByRole("row", { name: /Deliver bundles on time/ }).click();
  await expect(page.getByRole("complementary", { name: "Deliver bundles on time" }).locator("[data-added-late]")).toContainText("Added late");
  await page.keyboard.press("Escape");
  await page.getByRole("row", { name: /Margin discipline/ }).click();
  await expect(page.getByRole("complementary", { name: "Margin discipline" }).locator("[data-objective-kind]")).toBeVisible();
  await expect(page.locator("[data-added-late]")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await be(page, /Erik S\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  await expect(page.getByText("Only admins can change the cycle.")).toBeVisible();
  await expect(page.locator("[data-cycle-form]").getByLabel("Check-in day")).toBeDisabled();
});
