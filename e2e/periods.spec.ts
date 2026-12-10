import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
};

test("Strategy › History: last quarter, how it ended, objectives open their drawer", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=history");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("History");
  const q1 = page.locator("[data-history-period='Q1 FY27']");
  await expect(q1).toContainText("% progress");
  await expect(q1.getByText("Secure by default")).toBeVisible();
  await axe(page);
  await q1.getByText("Secure by default").click();
  await expect(page.getByRole("complementary", { name: "Secure by default" })).toBeVisible();
});

test("Outline: a closed period is read-only; the next one holds the planning drafts", async ({ page }) => {
  await page.goto("/northwind/execution?scope=all");
  await page.getByRole("combobox", { name: "Period" }).selectOption({ label: "Q1 FY27 · closed" });
  await expect(page).toHaveURL(/period=/);
  await expect(page.locator("[data-closed-note]")).toContainText("Q1 FY27 is closed");
  await expect(page.getByText("Open the DACH market")).toBeVisible();
  await expect(page.getByText("Grow in DACH")).toHaveCount(0);
  await axe(page);
  await page.getByText("Customers with MFA everywhere").first().click();
  const drawer = page.getByRole("complementary", { name: "Customers with MFA everywhere" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("button", { name: /check in/i })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Period" }).selectOption({ label: "Q3 FY27 · next" });
  await expect(page.getByText("Open our Hamburg office")).toBeVisible();
  await expect(page.getByText("Grow in DACH")).toHaveCount(0);
});

test("Settings › Periods: start the next period, then Undo", async ({ page }) => {
  await page.goto("/northwind/settings/organization?tab=periods");
  const table = page.locator("[data-box='org-periods']");
  await expect(table.getByRole("row", { name: /Q2 FY27.*current/ })).toBeVisible();
  await axe(page);
  await page.getByRole("button", { name: "Start next period" }).click();
  await page.getByRole("button", { name: "Start Q3 FY27" }).click();
  await expect(page.getByText("Q3 FY27 has started")).toBeVisible();
  await expect(table.getByRole("row", { name: /Q2 FY27.*closed/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /Q4 FY27.*next/ })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(table.getByRole("row", { name: /Q2 FY27.*current/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /Q4 FY27/ })).toHaveCount(0);
});

test("Settings › Periods: start closing (check-ins lock, grading stays) and add an annual cycle, each with Undo (F1)", async ({ page }) => {
  await page.goto("/northwind/settings/organization?tab=periods");
  const table = page.locator("[data-box='org-periods']");
  await page.getByRole("button", { name: "Start closing Q2 FY27" }).click();
  await expect(page.getByText("Q2 FY27 is closing: grading is open, check-ins are locked")).toBeVisible();
  await expect(table.getByRole("row", { name: /Q2 FY27.*Closing/ })).toBeVisible();
  await axe(page);
  await page.locator("[data-toasts] > *", { hasText: "is closing" }).getByRole("button", { name: "Undo" }).click();
  await expect(table.getByRole("row", { name: /Q2 FY27.*current/ })).toBeVisible();

  await page.getByRole("button", { name: "Add annual cycle FY27" }).click();
  await expect(page.getByText("Annual cycle FY27 added")).toBeVisible();
  await expect(table.getByRole("row", { name: /FY27 \(annual\)/ })).toBeVisible();
  await page.locator("[data-toasts] > *", { hasText: "Annual cycle" }).getByRole("button", { name: "Undo" }).click();
  await expect(table.getByRole("row", { name: /FY27 \(annual\)/ })).toHaveCount(0);
});
