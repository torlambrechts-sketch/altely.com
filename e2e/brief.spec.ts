import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/parity/lab-brief-${name}.png`, fullPage: true });

// Lab › Executive brief: every portfolio against plan (docs/lab.md).
test.describe("Lab › Executive brief", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test("four answers, spend against plan, health and the agent's read", async ({ page }) => {
    await page.goto("/northwind/lab/planner", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Executive brief" }).first().click();
    await expect(page).toHaveURL(/\/lab\/brief/);
    const box = page.getByTestId("brief-answers");
    for (const q of ["Are we on track?", "Where is money at risk?", "What needs me?", "What needs a look?"]) await expect(box).toContainText(q);
    await expect(box).toContainText("6 of 10 on plan");
    await expect(box).toContainText("4 decisions");
    await expect(page.getByTestId("brief-spend").locator("[data-month]")).toHaveCount(12);
    await expect(page.getByTestId("brief-health").locator("[data-health]")).toHaveCount(3);
    await expect(page.getByTestId("brief-read")).toContainText("decisions are waiting on you");
    await noSeriousA11y(page);
    await shot(page, "brief");
  });

  test("portfolios: drill into money at risk; an initiative shows outcomes, money and plan in the side window", async ({ page }) => {
    await page.goto("/northwind/lab/brief", { waitUntil: "networkidle" });
    await page.getByTestId("brief-answers").getByRole("button", { name: /Drill into the 3/ }).click();
    const list = page.getByTestId("brief-portfolios");
    await expect(list.locator('[data-item^="initiative:"]')).toHaveCount(3);
    await expect(page).toHaveURL(/money=under/);
    await list.locator('[data-item^="initiative:"]', { hasText: "Partner program DACH" }).click();
    // The side window sits beside the list (no drawer); the row stays highlighted.
    const side = page.getByTestId("brief-side");
    await expect(side).toContainText("Partner program DACH");
    await expect(page.locator("[data-drawer]")).toHaveCount(0);
    await expect(list.locator('[data-selected]')).toContainText("Partner program DACH");
    const out = side.getByTestId("drawer-outcomes");
    await expect(out).toContainText("Key results it moves");
    await expect(out).toContainText("German revenue");
    await expect(out).toContainText("Next milestones");
    await side.getByRole("tab", { name: "Money" }).click();
    await expect(side.getByTestId("drawer-money")).toContainText("-65% vs plan");
    await side.getByRole("tab", { name: "Plan" }).click();
    await expect(side.getByTestId("brief-side-plan")).toContainText("Progress");
    await noSeriousA11y(page);
    await shot(page, "portfolios");
    // Open initiative opens the full item drawer; × closes the side window.
    await side.getByRole("button", { name: "Open initiative" }).click();
    await expect(page.locator('[data-drawer^="initiative:"]')).toBeVisible();
    await page.keyboard.press("Escape");
    await side.getByRole("button", { name: "Close" }).click();
    await expect(side).toHaveCount(0);
    // "What needs a look?" shows its initiative in the side window.
    await page.getByTestId("brief-answers").getByRole("button", { name: /Open the detail/ }).click();
    await expect(page.getByTestId("brief-side")).toBeVisible();
    await expect(page).toHaveURL(/pick=initiative/);
  });

  test("portfolios: each portfolio is a card; picking a portfolio selects the whole group and sums it in the side window", async ({ page }) => {
    await page.goto("/northwind/lab/brief?view=portfolios", { waitUntil: "networkidle" });
    const list = page.getByTestId("brief-portfolios");
    await expect(list.locator("[data-group]")).toHaveCount(4);
    const group = list.locator("[data-group]").first();
    await group.locator('[data-item^="pillar:"]').click();
    await expect(group).toHaveClass(/border-navy/);
    const side = page.getByTestId("brief-side");
    await expect(side).toHaveAttribute("data-side", /^pillar:/);
    await expect(side).toContainText("Win mid-market managed services");
    await expect(side).toContainText("Portfolio · 4 initiatives");
    await expect(side.getByTestId("drawer-outcomes")).toContainText("Key results it moves");
    await side.getByRole("tab", { name: "Money" }).click();
    await expect(side.getByTestId("drawer-money")).toContainText("€2.11m");
    await side.getByRole("tab", { name: "Plan" }).click();
    await expect(side.getByTestId("brief-side-plan")).toContainText("Partner program DACH");
    await expect(page).toHaveURL(/pick=pillar/);
    await noSeriousA11y(page);
    await shot(page, "portfolio-group");
  });

  test("decisions: approve one (toast with Undo) and undo it", async ({ page }) => {
    await page.goto("/northwind/lab/brief?view=decisions", { waitUntil: "networkidle" });
    const list = page.getByTestId("brief-decisions");
    const rows = list.locator("tbody tr");
    await expect(rows).toHaveCount(4);
    await rows.first().getByRole("button", { name: "Approve" }).click();
    await expect(rows).toHaveCount(3);
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(rows).toHaveCount(4);
    await shot(page, "decisions");
  });
});
