import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png`, fullPage: true });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("wave 8", () => {
  test("move a project in Portfolio beyond team capacity: capacity fit flags the overloaded month", async ({ page }) => {
    await page.goto("/northwind/work/portfolio");
    await noSeriousA11y(page);
    const erp = page.locator('[data-portfolio="ERP consolidation"]');
    await expect(erp).toHaveAttribute("data-fit", "fit");
    await shot(page, "portfolio-roadmap");
    await page.getByRole("button", { name: "One month earlier: ERP consolidation" }).click();
    await expect(erp).toHaveAttribute("data-fit", "over");
    await expect(page.locator('[data-row]', { has: erp })).toContainText("Overbooks Lena V. Jan 27");
    await page.getByRole("tab", { name: "Capacity" }).click();
    await expect(page.locator('[data-load="Lena V. 2027-01"]')).toHaveAttribute("data-over", "true");
    await expect(page.locator('[data-load="Lena V. 2027-01"]')).toHaveText("50");
    await noSeriousA11y(page);
    await shot(page, "portfolio-capacity");
    // Workspace detail tabs and the initiative project view.
    await page.getByRole("tab", { name: "Roadmap" }).click();
    await page.getByRole("link", { name: "ERP consolidation", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("ERP consolidation");
    await page.getByRole("tab", { name: /People/ }).click();
    await expect(page.locator('[data-box="workspace"]')).toContainText("Lena V.");
    await page.getByRole("tab", { name: "Overview" }).click();
    await page.locator('[data-box="workspace"] a').first().click();
    await expect(page).toHaveURL(/\/strategy\/initiatives\//);
    await expect(page.locator('[data-box="ini-workspaces"]')).toContainText("ERP consolidation");
    await noSeriousA11y(page);
    await shot(page, "initiative-project");
  });

  test("invite users from a CSV file: users created with roles, errors listed per row", async ({ page }) => {
    await page.goto("/northwind/settings/organization?tab=users");
    await page.getByRole("button", { name: "Import CSV" }).click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Or paste the rows").fill([
      "name,email,title,role,unit",
      "Nora K.,nora.k@northwind.example,Controller,Contributor,Finance",
      "Olav P.,olav.p@northwind.example,Analyst,Strategy owner,Sales & Marketing",
      "Bad Mail,not-an-email,,Contributor,",
      "Who Knows,who@northwind.example,,Wizard,",
    ].join("\n"));
    await d.getByRole("button", { name: "Import" }).click();
    await expect(d.getByTestId("csv-result")).toContainText("2 invited · 2 rows with errors");
    await expect(d.locator('[data-error-line="4"]')).toContainText("not-an-email is not a valid email address");
    await expect(d.locator('[data-error-line="5"]')).toContainText("Unknown role: Wizard");
    await noSeriousA11y(page);
    await shot(page, "settings-csv-import");
    await d.getByRole("button", { name: "Close", exact: true }).last().click();
    const people = page.locator('[data-box="org-structure-people"], [data-box*="people"]').first();
    await expect(people).toContainText("Nora K.");
    await expect(page.locator("tr", { hasText: "Olav P." })).toContainText("Strategy owner");
  });

  test("turn on the weekly digest: the preview lists priorities, check-ins due and scorecard misses", async ({ page }) => {
    await page.goto("/northwind/settings/notifications");
    await expect(page.locator('[data-box="ntf-preview"]')).toContainText("Turn on the weekly digest");
    await page.getByRole("switch", { name: /Weekly digest/ }).check();
    const preview = page.getByRole("article", { name: "This week's digest" });
    await expect(preview).toContainText("Priorities");
    await expect(preview.locator('[data-digest="priority"]').first()).toBeVisible();
    await expect(preview.locator('[data-digest="check-in"]').first()).toBeVisible();
    await expect(preview.locator('[data-digest="miss"]').first()).toContainText("against");
    await noSeriousA11y(page);
    await shot(page, "settings-notifications");
    await page.goto("/northwind/settings/integrations");
    await expect(page.locator('[data-card="Survey results sheet"]')).toContainText("Needs attention");
    await page.locator('[data-card="Survey results sheet"]').getByRole("button", { name: "Reconnect" }).click();
    await expect(page.locator('[data-card="Survey results sheet"]')).toContainText("Connected");
    await noSeriousA11y(page);
    await shot(page, "settings-data-sources");
  });
});
