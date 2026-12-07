import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png`, fullPage: true });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("wave 9", () => {
  test("sign up, create an organisation, import a spreadsheet: lands on the foundation with the imported objectives and key results", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Your name").fill("Siri Havn");
    await page.getByLabel("Work email").fill(`siri.${Date.now()}@havn.example`);
    await page.getByLabel("Password").fill("havn-pass-2027");
    await page.getByLabel("Organisation name").fill("Havn Shipping");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/havn-shipping(-\d+)?\/onboarding/);
    await noSeriousA11y(page);
    await shot(page, "onboarding-org");
    await page.getByLabel("Organisation name").fill("Havn Shipping Group");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Purpose").fill("Keep the coast moving.");
    await page.getByLabel("Ambition 1").fill("Zero-emission fleet by 2030");
    await page.getByRole("button", { name: "Next" }).click();
    // Excel upload: two good pillars, two bad rows listed by row number.
    await page.getByLabel("Excel (.xlsx) or CSV file").setInputFiles("e2e/fixtures/plan.xlsx");
    await expect(page.getByTestId("sheet-rows")).toHaveText("6 rows read from the file");
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await expect(page.getByTestId("import-result")).toHaveText("3 objectives and 4 key results imported");
    await expect(page.locator('[data-error-line="6"]')).toContainText("Objective is missing");
    await expect(page.locator('[data-error-line="7"]')).toContainText("high is not a number");
    await shot(page, "onboarding-import");
    await page.getByRole("button", { name: "Next" }).click();
    await page.getByLabel("Leader 1: name").fill("Ola Kyst");
    await page.getByLabel("Leader 1: email").fill(`ola.${Date.now()}@havn.example`);
    await page.getByRole("button", { name: "Send invitations" }).click();
    await expect(page.getByText(/Invited: Ola Kyst/)).toBeVisible();
    await page.getByRole("button", { name: "Finish and open the foundation" }).click();
    await expect(page).toHaveURL(/\/strategy\/foundation\?tab=pillars/);
    await expect(page.locator("tr", { hasText: "Growth" })).toContainText("2");
    await expect(page.locator('[data-krs="Growth"]')).toHaveText("3");
    await expect(page.locator('[data-krs="People"]')).toHaveText("1");
    await noSeriousA11y(page);
    await shot(page, "onboarding-foundation");
    await page.goto(page.url().replace(/strategy\/foundation.*/, "strategy/plan"));
    await expect(page.getByText("Nordic revenue")).toBeVisible();
    await expect(page.getByText("Partner share of revenue")).toBeVisible();
  });

  test("plans and billing: current plan, seats, change plan", async ({ page }) => {
    await page.goto("/northwind/settings/billing");
    await expect(page.locator("[data-current-plan]")).toHaveText("Business");
    await expect(page.locator('[data-card="Free"]')).toContainText("Up to 5 users: you have more");
    await noSeriousA11y(page);
    await shot(page, "settings-billing");
    await page.getByRole("button", { name: "Choose plan Team" }).click();
    await expect(page.locator("[data-current-plan]")).toHaveText("Team");
    await page.getByRole("button", { name: "Undo" }).first().click();
    await expect(page.locator("[data-current-plan]")).toHaveText("Business");
  });
});
