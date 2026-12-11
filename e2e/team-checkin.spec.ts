import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("team check-in mode steps through the team's key results, missing ones first; Check in opens one (F6)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await page.getByRole("button", { name: "Team check-in" }).click();
  const dlg = page.getByRole("dialog", { name: /Team check-in · 1 of \d+/ });
  await expect(dlg).toBeVisible();
  await noSeriousA11y(page);
  const first = await dlg.locator("[data-team-checkin]").getAttribute("data-team-checkin");
  await dlg.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: /Team check-in · 2 of/ })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "Previous" }).click();
  await expect(page.getByRole("dialog").locator("[data-team-checkin]")).toHaveAttribute("data-team-checkin", first!);
  await page.getByRole("dialog").getByRole("button", { name: "Check in" }).click();
  await expect(page.getByRole("complementary", { name: first! })).toBeVisible();
});
