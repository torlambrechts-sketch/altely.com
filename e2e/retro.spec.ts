import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("a team lead writes the team retrospective at close, with confidence accuracy; Undo", async ({ page }) => {
  await page.goto("/northwind/execution?tab=close");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/execution?tab=close&scope=all");
  const box = page.locator("[data-box='execution.retro']");
  const row = box.getByRole("row", { name: /Security Operations/ });
  await expect(row).toContainText("Not written yet");
  await expect(row.locator("[data-accuracy]")).toContainText("%");
  await expect(box.getByRole("button", { name: "Write: Finance" })).toHaveCount(0);
  await expect(page.locator("[data-box='execution.accuracy'] [data-accuracy-point]").first()).toBeVisible();
  await row.getByRole("button", { name: "Write: Security Operations" }).click();
  const form = page.locator("[data-retro-form]");
  await form.getByLabel("What worked?").fill("The P1 playbook cut response time.");
  await form.getByLabel("What did not work?").fill("Night shift handovers.");
  await form.getByLabel("What do we change next period?").fill("One handover template.");
  await noSeriousA11y(page);
  await form.getByRole("button", { name: "Save retrospective" }).click();
  await expect(page.getByText("Retrospective saved for Security Operations")).toBeVisible();
  await expect(row.locator("[data-retro]")).toContainText("The P1 playbook cut response time.");
  await page.locator("[data-toasts] > *", { hasText: "Retrospective saved" }).getByRole("button", { name: "Undo" }).click();
  await expect(row).toContainText("Not written yet");
});

test("last quarter's retrospective shows under Close for the closed period", async ({ page }) => {
  await page.goto("/northwind/execution?tab=close&scope=all");
  await page.getByRole("combobox", { name: "Period" }).selectOption({ label: "Q1 FY27 · closed" });
  await expect(page.locator("[data-box='execution.retro']")).toContainText("Hiring from our own service desk");
});
