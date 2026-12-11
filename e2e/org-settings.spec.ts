import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).last().getByRole("button", { name: "Undo" }).click();

test("an admin calls objectives Goals and key results Measures, with status thresholds; the wording changes everywhere, then Undo (F19, F7)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-wording-form]");
  await noSeriousA11y(page);
  await f.getByLabel("Call objectives").selectOption("Goal");
  await f.getByLabel("Call key results").selectOption("Measure");
  await f.getByLabel(/At risk when behind/).fill("15");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Wording and status rules saved")).toBeVisible();
  await expect(page.getByText("Call goals")).toBeVisible();
  await expect(page.getByText("Call measures")).toBeVisible();
  await undo(page, "Wording and status rules saved");
  await expect(page.getByText("Call objectives")).toBeVisible();
});

test("save an objective as a template, publish it to the library, use it, with Undo (F17)", async ({ page }) => {
  await page.goto("/northwind/execution");
  await page.getByRole("combobox", { name: "Units" }).selectOption({ label: "Northwind Group" });
  await page.getByRole("row", { name: /Grow in DACH/ }).first().click();
  const d = page.getByRole("complementary", { name: "Grow in DACH" });
  await drawerMore(d);
  await d.getByRole("button", { name: "Save as template" }).click();
  await expect(page.getByText("Saved “Grow in DACH” as a template (draft)")).toBeVisible();

  await page.goto("/northwind/execution?tab=library");
  const card = page.locator("[data-template^='org:']").filter({ hasText: "Grow in DACH" });
  await expect(card.locator("[data-template-draft]")).toBeVisible();
  await card.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText("“Grow in DACH” is published in the library")).toBeVisible();
  await expect(card.locator("[data-template-draft]")).toHaveCount(0);
  await undo(page, "is published");
  await expect(card.locator("[data-template-draft]")).toBeVisible();
  await card.getByRole("button", { name: "Use template: Grow in DACH" }).click();
  await expect(page.locator("[data-side-form]:has([data-objective-form])").getByLabel("Title")).toHaveValue("Grow in DACH");
  await expect(page.locator("[data-template-krs]")).toContainText("Partner-sourced pipeline");
});
