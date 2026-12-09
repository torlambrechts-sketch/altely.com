import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("an owner checks in from the drawer, and Undo takes it back", async ({ page }) => {
  await page.goto("/northwind/home?tab=me");
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: /Paul W\./ }).click();
  const due = page.locator("[data-box='home.me.due']");
  await expect(due.getByRole("button", { name: /Hamburg partners signed/ })).toBeVisible();

  await due.getByRole("button", { name: /Hamburg partners signed/ }).click();
  const drawer = page.getByRole("complementary", { name: "Hamburg partners signed" });
  await drawer.getByRole("button", { name: "Check in" }).click();
  const form = drawer.locator("[data-checkin-form]");
  await form.getByLabel(/Value/).fill("2");
  await form.getByLabel("Status").selectOption("on_track");
  await form.getByLabel("One sentence").fill("HanseNet signed after the MDR plan.");
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Save check-in" }).click();

  await expect(page.getByText("Checked in on Hamburg partners signed")).toBeVisible();
  await expect(drawer.locator("[data-history] li").first()).toContainText("HanseNet signed after the MDR plan.");
  await expect(drawer.locator("[data-history] li").first()).toContainText("2 of 3");
  await expect(due.getByRole("button", { name: /Hamburg partners signed/ })).toHaveCount(0);
  await page.screenshot({ path: "test-results/screens/checkin-saved.png" });

  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(drawer.locator("[data-history] li").first()).not.toContainText("HanseNet signed after the MDR plan.");
  await expect(due.getByRole("button", { name: /Hamburg partners signed/ })).toBeVisible();
});

test("people who neither own nor contribute cannot check in", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  await page.locator("[data-box=home-krs]").getByRole("row", { name: /German revenue/ }).click();
  const drawer = page.getByRole("complementary", { name: "German revenue" });
  await expect(drawer.getByRole("heading", { name: "German revenue" })).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Check in" })).toHaveCount(0);
});
