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

  test("four answers, spend against plan, health, the agent's read and questions", async ({ page }) => {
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
    // A ready-made question opens the agent with the answer worked out from the data.
    await page.getByTestId("brief-ask").locator('[data-question="release"]').click();
    const agent = page.getByTestId("brief-agent");
    await expect(agent).toContainText("Where can I release budget?");
    await expect(agent).toContainText("Customer portal v2");
    await page.getByRole("button", { name: "Close" }).last().click();
  });

  test("portfolios: drill into money at risk; an initiative opens its outcomes and money in the drawer", async ({ page }) => {
    await page.goto("/northwind/lab/brief", { waitUntil: "networkidle" });
    await page.getByTestId("brief-answers").getByRole("button", { name: /Drill into the 3/ }).click();
    const list = page.getByTestId("brief-portfolios");
    await expect(list.locator('[data-item^="initiative:"]')).toHaveCount(3);
    await expect(page).toHaveURL(/money=under/);
    await list.locator('[data-item^="initiative:"]', { hasText: "Partner program DACH" }).click();
    const out = page.getByTestId("drawer-outcomes");
    await expect(out).toContainText("Key results it moves");
    await expect(out).toContainText("German revenue");
    await expect(out).toContainText("Next milestones");
    await page.getByRole("tab", { name: "Money" }).click();
    await expect(page.getByTestId("drawer-money")).toContainText("-65% vs plan");
    await noSeriousA11y(page);
    await shot(page, "portfolios");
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
