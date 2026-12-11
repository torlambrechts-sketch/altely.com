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
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();

test("a co-owner edits the objective's tags; the drawer shows co-owners, tags and level, then Undo (F2)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Marta O\./);
  await page.getByRole("combobox", { name: "Units" }).selectOption({ label: "Northwind Group" });
  await page.getByRole("row", { name: /Grow in DACH/ }).first().click();
  const d = page.getByRole("complementary", { name: "Grow in DACH" });
  await expect(d.locator("[data-co-owners]")).toHaveText("Marta O.");
  await expect(d.locator("[data-level]")).toHaveText("Organisation");
  await expect(d.locator("[data-tags]")).toContainText("DACH");
  await noSeriousA11y(page);
  await drawerMore(d);
  await d.getByRole("button", { name: "Edit", exact: true }).click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await f.getByLabel("Tags").fill("DACH, Growth, Partners");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved Grow in DACH")).toBeVisible();
  await expect(d.locator("[data-tags]")).toContainText("Partners");
  await undo(page, "Saved Grow in DACH");
  await expect(d.locator("[data-tags]")).not.toContainText("Partners");
});

test("a milestone key result with a due date and a monthly cadence (F3)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("row", { name: /Win our first German partners/ }).first().click();
  const d = page.getByRole("complementary", { name: "Win our first German partners" });
  await d.getByRole("button", { name: "Add key result" }).click();
  const kf = page.locator("[data-side-form]:has([data-kr-form])");
  await kf.getByLabel("Title").fill("Partner contract template signed off");
  await kf.getByRole("radio", { name: "Milestone" }).click();
  await expect(kf.getByLabel("Target")).toHaveCount(0);
  await kf.getByLabel("Due").fill("2027-01-15");
  await kf.getByLabel("Check-in cadence").selectOption("monthly");
  await kf.getByRole("button", { name: "Add key result" }).click();
  await expect(page.getByText("Key result added: Partner contract template signed off")).toBeVisible();
  await d.getByRole("tab", { name: "Key results" }).click();
  await d.getByRole("button", { name: /Partner contract template signed off/ }).click();
  const kd = page.getByRole("complementary", { name: "Partner contract template signed off" });
  await expect(kd.locator("[data-kr-due]")).toHaveText("2027-01-15");
  await expect(kd.locator("[data-kr-cadence]")).toHaveText("Every month");
  await expect(kd.locator("[data-kr-summary]")).toContainText("Not done");
  await undo(page, "Key result added");
  await page.waitForLoadState("networkidle");
  await expect.poll(async () => { await page.reload(); return page.getByText("Partner contract template signed off").count(); }).toBe(0);
});
