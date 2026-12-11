import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  // An open drawer covers the avatar menu: close it first.
  if (await page.getByRole("complementary").count()) await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const SOC = "A faster, calmer SOC";

test("a private objective is hidden from others, and its link shows nothing (AC15)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("row", { name: new RegExp(SOC) }).click();
  const d = page.getByRole("complementary", { name: SOC });
  await drawerMore(d);
  await d.getByRole("button", { name: "Edit", exact: true }).click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await f.getByLabel("Visibility").selectOption("private");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(f.getByRole("alert")).toContainText("Say why the objective is private.");
  await f.getByLabel("Why is it private?").fill("Vendor negotiation in progress");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Save" }).click();
  await expect(d.locator("[data-private]")).toContainText("Vendor negotiation in progress");
  const link = page.url();
  await page.keyboard.press("Escape");

  await be(page, /Emma B\./);
  await page.goto(link);
  await expect(page.getByRole("row", { name: /Grow in DACH/ })).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(SOC) })).toHaveCount(0);
  await expect(page.getByRole("complementary", { name: SOC })).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText(SOC);
  await expect(page.locator("[data-no-access]")).toContainText("You don't have access to that item.");
  // F13: ask for access; the owner grants it from the drawer; then it opens (Undo of the grant is covered by the toast).
  await page.locator("[data-no-access]").getByRole("button", { name: "Request access" }).click();
  await expect(page.getByText("Access requested. The owner is told.")).toBeVisible();
  await be(page, /Samuel O\./);
  await page.goto(link);
  await expect(d.locator("[data-access-request='pending']")).toContainText("Emma B. asks for access");
  await d.locator("[data-access-request='pending']").getByRole("button", { name: "Grant" }).click();
  await expect(page.getByText("Access granted")).toBeVisible();
  await expect(d.locator("[data-shared-with]")).toContainText("Emma B.");
  await be(page, /Emma B\./);
  await page.goto(link);
  await expect(page.getByRole("complementary", { name: SOC })).toBeVisible();

  // Back to public for the other specs.
  await be(page, /Samuel O\./);
  await page.goto(link);
  await drawerMore(d);
  await d.getByRole("button", { name: "Edit", exact: true }).click();
  await f.getByLabel("Visibility").selectOption("public");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(d.locator("[data-private]")).toHaveCount(0);
});

test("a board viewer sees only company OKRs (AC24)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Ben R\./);
  await page.goto("/northwind/execution?scope=all");
  await expect(page.getByRole("row", { name: /Grow in DACH/ })).toBeVisible();
  await expect(page.getByRole("row", { name: new RegExp(SOC) })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New objective" })).toHaveCount(0);
  await page.goto("/northwind/reports?tab=teams");
  await expect(page.locator("[data-box='reports.teams']")).not.toContainText("Security Operations");
});

test("a deleted objective goes to the trash for 30 days and can be restored (AC16)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Tor L\./);
  await page.getByRole("row", { name: /Margin discipline/ }).click();
  const d = page.getByRole("complementary", { name: "Margin discipline" });
  await drawerMore(d);
  await d.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog")).toContainText("moves to the trash");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted Margin discipline")).toBeVisible();
  await expect(page.getByRole("row", { name: /Margin discipline/ })).toHaveCount(0);

  await page.goto("/northwind/execution?tab=trash");
  const row = page.locator("[data-box='execution.trash']").getByRole("row", { name: /Margin discipline/ });
  await expect(row).toContainText("30 days");
  await noSeriousA11y(page);
  await row.getByRole("button", { name: "Restore: Margin discipline" }).click();
  await expect(page.getByText("Restored Margin discipline")).toBeVisible();
  await expect(row).toHaveCount(0);
  await page.goto("/northwind/execution?scope=all");
  await expect(page.getByRole("row", { name: /Margin discipline/ })).toBeVisible();
  await page.getByRole("row", { name: /Margin discipline/ }).click();
  await page.getByRole("complementary", { name: "Margin discipline" }).getByRole("tab", { name: "History" }).click();
  await expect(page.locator("[data-timeline-list]")).toContainText(/deleted|removed/i);
});

test("a commenter can comment but not check in; a board member's access ends on a date (F13)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/organization?tab=users");
  const role = page.getByRole("combobox", { name: "Role: Paul W." });
  const before = await role.inputValue();
  await role.selectOption({ label: "Commenter" });
  await expect(page.getByText(/Paul W\..*Commenter/)).toBeVisible();

  await be(page, /Paul W\./);
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("row", { name: /Hamburg partners signed/ }).click();
  const d = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await expect(d).toBeVisible();
  await expect(d.getByRole("button", { name: "Check in" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "New objective" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/organization?tab=users");
  await page.getByRole("combobox", { name: "Role: Paul W." }).selectOption(before);

  // Ben's access ends yesterday: the org shows "access ended"; the demo goes back to its default person.
  await page.getByRole("row", { name: /Ben R\./ }).getByText("Ben R.").click();
  const p = page.getByRole("complementary", { name: "Ben R." });
  const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  await p.getByLabel("Access until: Ben R.").fill(yesterday);
  await p.locator("[data-access-until]").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(`Ben R.'s access ends after ${yesterday}`)).toBeVisible();
  await noSeriousA11y(page);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: /Ben R\./ }).click();
  await page.goto("/northwind/home");
  await expect(page).toHaveURL(/\/access-ended/);
  await expect(page.locator("main")).toContainText(`Your access to this organisation ended on ${yesterday}.`);
  await noSeriousA11y(page);
  await page.getByRole("button", { name: "Back to the demo" }).click();
  await expect(page).toHaveURL(/\/northwind\/home/);
  await page.goto("/northwind/settings/organization?tab=users");
  await page.getByRole("row", { name: /Ben R\./ }).getByText("Ben R.").click();
  await page.getByRole("complementary", { name: "Ben R." }).locator("[data-access-until]").getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("Ben R.'s access has no end date")).toBeVisible();
});
