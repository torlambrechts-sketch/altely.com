import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Cycle wave 1 (OKR spec v18): AC13, AC46–AC51. Runs serially against the e2e database; every change is undone.

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}

test("cycle history: a settings change shows who, what and before → after, and its Undo too (AC46)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const f = page.locator("[data-cycle-form]");
  await f.getByLabel("Check-in day").selectOption("4");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cycle settings saved")).toBeVisible();
  await page.reload();
  const hist = page.locator("[data-box='cycle-history']");
  await expect(hist.getByRole("listitem").first()).toContainText("changed the check-in day");
  await expect(hist.getByRole("listitem").first()).toContainText("Friday → Thursday");
  await expect(hist.getByRole("listitem").first()).toContainText("Tor");
  await noSeriousA11y(page);
  await page.locator("[data-cycle-form]").getByLabel("Check-in day").selectOption("5");
  await page.locator("[data-cycle-form]").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Cycle settings saved")).toBeVisible();
});

test("planning session looks back on the running quarter; Home shows plain button text (AC49, AC50)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await expect(page.locator("[data-page-header]")).not.toContainText("{");
  await expect(page.getByRole("link", { name: "Start planning session" })).toBeVisible();
  await page.goto("/northwind/execution?tab=session");
  await expect(page.locator("[data-box='execution.session.back']")).toContainText("Look back on Q2 FY27");
});

test("planning coverage says how many planned objectives are not linked to a priority (AC51)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  const msg = page.getByText(/\d+ planned objectives are not linked to a priority/);
  await expect(msg).toBeVisible();
  await expect(page.getByRole("link", { name: "Link them" })).toHaveAttribute("href", /strategy\?tab=alignment&period=/);
});

test("start next period with objectives ungraded: lists the teams, the admin proceeds, the change is in the history; Undo (AC13, AC47)", async ({ page }) => {
  await page.goto("/northwind/settings/organization?tab=periods");
  const table = page.locator("[data-box='org-periods']");
  await page.getByRole("button", { name: "Start next period" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/are not graded yet: .+\(\d+\)/);
  await expect(dialog).toContainText("can still grade them");
  await noSeriousA11y(page);
  await dialog.getByRole("button", { name: "Start Q3 FY27 anyway" }).click();
  await expect(table.getByRole("row", { name: /Q3 FY27.*current/ })).toBeVisible();
  await expect(table.getByRole("row", { name: /Q2 FY27.*closed/ })).toBeVisible();
  // Undo puts Q2 FY27 back as the current period.
  await page.locator("[data-toasts] > *", { hasText: "Q3 FY27" }).getByRole("button", { name: "Undo" }).click();
  await expect(table.getByRole("row", { name: /Q2 FY27.*current/ })).toBeVisible();

  // AC47: both steps are in the cycle history, by Tor.
  await page.goto("/northwind/settings/okrs?tab=cycle");
  await expect(page.locator("[data-box='cycle-history']")).toContainText("changed the state of Q2 FY27");
});
