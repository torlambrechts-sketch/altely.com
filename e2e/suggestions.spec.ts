import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const SOC = "A faster, calmer SOC";

test("someone without edit rights suggests a title; the lead accepts it; Undo (AC21)", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await be(page, /Emma B\./);
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("row", { name: new RegExp(SOC) }).click();
  const d = page.getByRole("complementary", { name: SOC });
  await drawerMore(d);
  await expect(d.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
  await d.getByRole("button", { name: "Suggest a title" }).click();
  const f = page.locator("[data-suggest-form]");
  await f.getByLabel("New title").fill("A calm, fast SOC");
  await f.getByLabel("Why (optional)").fill("Shorter, and calm comes first.");
  await noSeriousA11y(page);
  await f.getByRole("button", { name: "Send suggestion" }).click();
  await expect(page.getByText(`Suggestion sent for ${SOC}`)).toBeVisible();
  await expect(d.locator("[data-suggestion='pending']")).toContainText("A calm, fast SOC");
  await expect(d.getByRole("button", { name: "Accept" })).toHaveCount(0);
  const link = page.url();
  await page.keyboard.press("Escape");

  await be(page, /Samuel O\./);
  await page.goto("/northwind/inbox");
  await expect(page.locator("[data-box='inbox.list']")).toContainText("Emma B. suggests renaming A faster, calmer SOC");
  await page.goto(link);
  await d.locator("[data-suggestion='pending']").getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("Renamed to A calm, fast SOC")).toBeVisible();
  await expect(page.getByRole("complementary", { name: "A calm, fast SOC" }).locator("[data-suggestion='accepted']")).toBeVisible();
  await page.locator("[data-toasts] > *", { hasText: "Renamed to" }).getByRole("button", { name: "Undo" }).click();
  await expect(d.locator("[data-suggestion='pending']")).toBeVisible();
  await d.getByRole("tab", { name: "History" }).click();
  await expect(d.locator("[data-timeline-list]")).toContainText("A calm, fast SOC");
});
