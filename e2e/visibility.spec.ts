import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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
  await d.getByRole("button", { name: "Edit", exact: true }).click();
  const f = page.locator("[data-objective-form]");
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
