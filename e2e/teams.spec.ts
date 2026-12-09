import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("Teams: a team opens with what it supports and who is in it", async ({ page }) => {
  await page.goto("/northwind/settings/organization?tab=teams");
  const row = page.getByRole("row", { name: /^Northwind Germany GmbH/ });
  await expect(row.getByRole("img", { name: /Paul W\., Emma B\./ })).toBeVisible();
  await noSeriousA11y(page);

  await row.click();
  const drawer = page.getByRole("complementary", { name: "Northwind Germany GmbH" });
  await expect(drawer).toContainText("1 objective · 3 key results");
  await drawer.getByRole("tab", { name: /Members/ }).click();
  await expect(drawer.locator("[data-roster='Paul W.']")).toContainText("Team lead");
  await expect(drawer.locator("[data-roster='Hanna S.']")).toContainText(/also in .*FP&A/);
  await page.screenshot({ path: "test-results/screens/teams-members.png" });
  await noSeriousA11y(page);

  // People who work on a team's key results without being members are contributors.
  await page.goto("/northwind/settings/organization?tab=teams");
  await page.getByRole("row", { name: /^Northwind Group/ }).click();
  const group = page.getByRole("complementary", { name: "Northwind Group" });
  await group.getByRole("tab", { name: /Members/ }).click();
  await expect(group.locator("[data-roster='Marta O.']")).toContainText("Contributor");

  // What a team supports opens that key result.
  await page.goto("/northwind/settings/organization?tab=teams");
  await page.getByRole("row", { name: /^Northwind Germany GmbH/ }).click();
  await page.getByRole("complementary").getByRole("button", { name: "German revenue" }).click();
  await expect(page.getByRole("complementary", { name: "German revenue" })).toBeVisible();
});
