import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("Ask Altely: search, a question, a page; Ctrl+K opens it; inbox sits in the top bar", async ({ page }) => {
  await page.goto("/northwind/home");
  const top = page.locator("[data-shell-topbar]");
  await expect(top.locator("[data-topbar-inbox]")).toBeVisible();
  await expect(page.locator("[data-rail] a[href*='/inbox']")).toHaveCount(0);

  await top.getByRole("button", { name: "Ask Altely" }).click();
  const dlg = page.getByRole("dialog", { name: "Ask Altely" });
  await dlg.locator("[data-ask-input]").fill("Hamburg");
  await expect(dlg.locator("[data-ask-item]").first()).toContainText("Hamburg");
  await noSeriousA11y(page);

  await dlg.locator("[data-ask-input]").fill("what is off track?");
  await expect(dlg.locator("[data-ask-answer]")).toContainText(/key result/);
  await expect(dlg.locator("[data-ask-item]").first()).toBeVisible();

  await dlg.locator("[data-ask-input]").fill("Library");
  await dlg.locator("[data-ask-item='Library']").click();
  await expect(page).toHaveURL(/execution\?tab=library/);
  await expect(dlg).toBeHidden();

  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog", { name: "Ask Altely" })).toBeVisible();
  await page.keyboard.press("Escape");
});
