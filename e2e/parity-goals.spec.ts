import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/goals.md: gp, ttgo, open, wkv, cbx, cmx.
test.describe("parity · Goals", () => {
  test("Individual goals with summary, status from progress and deadline, SMART checks, team rows", async ({ page }) => {
    await page.goto("/northwind/goals", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Individual goals");
    await expect(page.getByTestId("goals-summary")).toHaveText(/% average progress · \d+ of \d+ linked to the plan · \d+ of \d+ pass all SMART checks/);
    await expect(page.locator('[data-box="goals-mine"] tbody tr').first()).toContainText("From progress and deadline");
    await expect(page.locator("[data-smart]").first()).toHaveText(/\d\/5/);
    await expect(page.locator('[data-box="goals-team"]')).toContainText("Suggest a template");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/goals.png", fullPage: true });
  });

  test("click a person to open their goals; a goal opens in the drawer; Kanban; + Goal menu", async ({ page }) => {
    await page.goto("/northwind/goals", { waitUntil: "networkidle" });
    await page.locator('[data-person="Marta O."]').click();
    await expect(page).toHaveURL(/p=/);
    await expect(page.locator('[data-box="goals-mine"]')).toContainText("Build next quarter’s pipeline");
    await page.locator('[data-box="goals-mine"] tbody tr').first().click();
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("Build next quarter’s pipeline");
    await expect(drawer).toContainText("Measurable");
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "Kanban" }).click();
    await expect(page.locator('[data-column="at_risk"]')).toContainText("Build next quarter’s pipeline");
    await page.getByRole("button", { name: "More ways to add a goal" }).click();
    await page.getByRole("menuitem", { name: "From a template" }).click();
    await expect(page).toHaveURL(/templates\?type=goal/);
  });
});
