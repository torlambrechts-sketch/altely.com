import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/simple-strategy-${name}.png`, fullPage: true });

// Simple app › Strategy (docs/simple.md): Foundation, Company OKRs with the execution views, History — in the simple shell.
test.describe("Simple app › Strategy", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test("Foundation, Company OKRs and History are tabs of Strategy in the simple shell", async ({ page }) => {
    await page.goto("/northwind/s/home", { waitUntil: "networkidle" });
    await page.getByRole("navigation", { name: "Northwind Group" }).getByRole("link", { name: "Strategy" }).click();
    await expect(page).toHaveURL(/\/s\/strategy\/foundation/);
    await expect(page.getByRole("tab", { name: "Foundation" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Northwind Strategy");
    await noSeriousA11y(page);
    await shot(page, "foundation");

    await page.getByRole("tab", { name: "Company OKRs" }).click();
    await expect(page).toHaveURL(/\/s\/strategy\/okrs/);
    await page.getByRole("tab", { name: "Kanban" }).click();
    await expect(page).toHaveURL(/\/s\/strategy\/okrs\?view=kanban/);
    await shot(page, "okrs-kanban");
    await page.getByRole("tab", { name: "Heat map" }).click();
    await expect(page).toHaveURL(/view=heatmap/);

    await page.getByRole("tab", { name: "History" }).click();
    await expect(page).toHaveURL(/\/s\/strategy\/history/);
    await expect(page.getByText("Changed Key result · German revenue").first()).toBeVisible();
    await noSeriousA11y(page);
    await shot(page, "history");
  });

  test("a team change shows in History", async ({ page }) => {
    await page.goto("/northwind/s/teams", { waitUntil: "networkidle" });
    await page.getByRole("table", { name: "Teams" }).getByText("Growth DACH").click();
    await page.waitForURL(/\/s\/teams\/[^?]+$/);
    await page.goto(`${page.url()}?tab=backlog`, { waitUntil: "networkidle" });
    await page.getByLabel("New item").fill("History check item");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.locator('[data-column="next"]').getByText("History check item")).toBeVisible();
    await page.goto("/northwind/s/strategy/history", { waitUntil: "networkidle" });
    await expect(page.getByText("History check item").first()).toBeVisible();
  });
});
