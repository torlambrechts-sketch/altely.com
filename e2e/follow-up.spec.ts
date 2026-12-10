import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}

test("Follow-up › For me: my actions and asks, overdue first, with the overdue badge; rows open the key result", async ({ page }) => {
  await page.goto("/northwind/follow-up");
  await be(page, /Paul W\./);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("For me");
  await expect(page.getByRole("link", { name: /Follow-up/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Follow-up, 1 unread" })).toBeVisible();
  const rows = page.locator("[data-box='follow.mine'] tbody tr");
  await expect(rows.first()).toContainText("MDR partner offer we can show HanseNet");
  await expect(rows.first()).toContainText("Overdue");
  await expect(page.locator("[data-box='follow.mine']")).toContainText("Send HanseNet the signed MDR plan");
  await noSeriousA11y(page);
  await rows.first().getByText("MDR partner offer we can show HanseNet").click();
  await expect(page.getByRole("complementary", { name: "Hamburg partners signed" })).toBeVisible();
});

test("Follow-up: the asked team accepts from the list, and Undo puts it back; All lists everyone's", async ({ page }) => {
  await page.goto("/northwind/follow-up");
  await be(page, /Samuel O\./);
  const row = page.getByRole("row", { name: /MDR partner offer we can show HanseNet/ });
  await expect(row).toContainText("→ Security Operations");
  await row.getByRole("button", { name: "Accept: MDR partner offer we can show HanseNet" }).click();
  await expect(page.getByText("Accepted: MDR partner offer we can show HanseNet")).toBeVisible();
  await expect(row.getByRole("button", { name: "Mark delivered: MDR partner offer we can show HanseNet" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(row.getByRole("button", { name: "Accept: MDR partner offer we can show HanseNet" })).toBeVisible();

  await page.getByRole("tab", { name: "All" }).click();
  await expect(page).toHaveURL(/tab=all/);
  const all = page.locator("[data-box='follow.all']");
  await expect(all).toContainText("Two SOC engineers for German-speaking on-call");
  await noSeriousA11y(page);
});
