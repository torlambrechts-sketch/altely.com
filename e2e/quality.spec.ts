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
}

test("quality hints while typing (AC11), a grade on the objective, and Undo", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Paul W\./);
  await page.getByRole("button", { name: "New objective" }).click();
  const of = page.locator("[data-side-form]:has([data-objective-form])");
  await of.getByLabel("Team").selectOption({ label: "Northwind Germany GmbH" });
  await of.getByLabel("Title").fill("Grow");
  await expect(of.locator("[data-quality-hint='short']")).toBeVisible();
  await expect(of.locator("[data-quality-hint='noSupports']")).toBeVisible();
  await noSeriousA11y(page);
  await of.getByLabel("Title").fill("Win the Hamburg mid-market");
  await of.getByLabel("Supports").selectOption({ index: 1 });
  // Slice 58b: the live quality box — clear title and a link pass; no key results yet is the one open hint (grade B).
  await expect(of.locator("[data-quality-hint]")).toHaveCount(1);
  await expect(of.locator("[data-quality-hint='noKrs']")).toBeVisible();
  await expect(of.locator("[data-quality-pass]")).toHaveCount(2);
  await expect(of.locator("[data-quality-box='B']")).toBeVisible();
  await of.getByRole("button", { name: "Create objective" }).click();

  const drawer = page.getByRole("complementary", { name: "Win the Hamburg mid-market" });
  await expect(drawer.locator("[data-quality-grade='B']")).toContainText("No key results yet");
  await drawer.getByRole("button", { name: "Add key result" }).click();
  const kf = page.locator("[data-side-form]:has([data-kr-form])");
  await kf.getByLabel("Title").fill("Launch the partner portal");
  await expect(kf.locator("[data-quality-hint='task']")).toContainText("This reads like a task");
  await kf.getByLabel("Title").fill("Partner portal sign-ups");
  await expect(kf.locator("[data-quality-hint]")).toHaveCount(0);
  await kf.getByLabel("Target").fill("40");
  await kf.getByRole("button", { name: "Add key result" }).click();
  await expect(page.getByText("Key result added: Partner portal sign-ups")).toBeVisible();
  // One key result: still B, with a nudge to add another.
  await expect(drawer.locator("[data-quality-grade='B']")).toContainText("Only one key result");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(drawer.locator("[data-quality-grade='B']")).toContainText("No key results yet");

  await drawerMore(drawer);
  await drawer.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted Win the Hamburg mid-market")).toBeVisible();
});
