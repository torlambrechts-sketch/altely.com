import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
};

test("Close: grade an objective (adjusted score needs a reason), then Undo", async ({ page }) => {
  const obj = "Win our first German partners";
  await page.goto("/northwind/execution?tab=close&scope=all");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Close");
  await expect(page.locator("[data-breadcrumb]")).toHaveText("Altely / Execution / Cycle / Close");
  const row = page.getByRole("row", { name: new RegExp(obj) });
  await expect(row).toContainText("Not graded");
  await row.getByRole("button", { name: `Grade: ${obj}` }).click();
  const form = page.locator("[data-grade-form]");
  await expect(form.locator("[data-grade-kr='Hamburg partners signed']")).toContainText("Calculated 0.3");
  await form.getByLabel("Score: Hamburg partners signed").fill("0.5");
  await form.getByLabel("Decision").selectOption("drop");
  await form.getByRole("button", { name: "Save grade" }).click();
  await expect(form.getByRole("alert")).toContainText("Say why the score of Hamburg partners signed");
  await form.getByLabel("Why this score").fill("Two more partners signed letters of intent");
  await form.getByLabel("What worked").fill("Joint calls with HanseNet");
  await form.getByLabel("What did not work").fill("Cold outreach to resellers");
  await form.getByLabel("What we learned").fill("Partners wait for the MDR offer; lead with it.");
  await axe(page);
  await form.getByRole("button", { name: "Save grade" }).click();
  await expect(page.getByText(`Graded: ${obj}`)).toBeVisible();
  await expect(row).toContainText("Drop");
  await expect(row).toContainText("Partners wait for the MDR offer");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(row).toContainText("Not graded");
});

test("PLAT-AC-40, PLAT-AC-45: History shows final scores and decisions of the closed quarter", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=history");
  const q1 = page.locator("[data-history-period='Q1 FY27']");
  await expect(q1.locator("[data-period-score]")).toContainText("Score");
  await expect(q1.getByRole("button", { name: /Engaged teams/ })).toContainText("Drop");
  await expect(q1.getByRole("button", { name: /Secure by default/ })).toContainText("Done");
  // AC40: one box with a collapsible section per period.
  await expect(page.locator("[data-box^='strategy.history']")).toHaveCount(1);
  await page.locator("[data-history-section='Q1 FY27'] button[aria-expanded='true']").click();
  await expect(q1).toHaveCount(0);
  // PLAT-AC-45: the closed section stays closed for this person after a reload; opening it again is remembered too.
  await expect.poll(async () => { await page.reload(); return q1.count(); }).toBe(0);
  await page.locator("[data-history-section='Q1 FY27'] button[aria-expanded='false']").click();
  await expect(q1).toHaveCount(1);
  await expect.poll(async () => { await page.reload(); return q1.count(); }).toBe(1);
});
