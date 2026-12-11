import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

const axe = async (page: Page) => {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
};

test("carry an objective over to the next quarter, Undo, carry again and find it there", async ({ page }) => {
  const obj = "Win our first German partners";
  await page.goto("/northwind/execution?scope=all");
  await page.getByText(obj).first().click();
  const drawer = page.getByRole("complementary", { name: obj });
  await drawerMore(drawer);
  await drawer.getByRole("button", { name: "Carry over to Q3 FY27" }).click();
  await expect(page.getByRole("dialog")).toContainText("3 unfinished key results");
  await axe(page);
  await page.getByRole("dialog").getByRole("button", { name: "Carry over" }).click();
  await expect(page.getByText(`${obj} carried over to Q3 FY27 with 3 key results`)).toBeVisible();
  await expect(drawer.locator("[data-carried]")).toHaveText("Carried over to Q3 FY27");
  await drawerMore(drawer);
  await expect(drawer.locator("[data-drawer-more]")).toBeVisible();
  await expect(drawer.getByRole("button", { name: "Carry over to Q3 FY27" })).toHaveCount(0);

  await page.getByRole("button", { name: "Undo" }).last().click();
  await drawerMore(drawer);
  await expect(drawer.getByRole("button", { name: "Carry over to Q3 FY27" })).toBeVisible();
  await expect(drawer.locator("[data-carried]")).toHaveCount(0);

  await drawer.getByRole("button", { name: "Carry over to Q3 FY27" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Carry over" }).click();
  await expect(drawer.locator("[data-carried]")).toHaveText("Carried over to Q3 FY27");
  await page.keyboard.press("Escape");

  await page.getByRole("combobox", { name: "Period" }).selectOption({ label: "Q3 FY27 · next" });
  await expect(page).toHaveURL(/period=/);
  await expect(page.getByRole("row", { name: /Hamburg partners signed/ })).toContainText("1 / 3");
  await page.getByText(obj).first().click();
  const copy = page.getByRole("complementary", { name: obj });
  await expect(copy.locator("[data-carried]")).toHaveText("Carried over from Q2 FY27");
  // Clean up: delete the copy (confirm), so the next quarter is empty again.
  await drawerMore(copy);
  await copy.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: new RegExp(obj) })).toHaveCount(0);
});
