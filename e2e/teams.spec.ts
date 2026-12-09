import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/simple-teams-${name}.png`, fullPage: true });
const toast = (page: Page, text: string | RegExp) => page.getByRole("status").filter({ hasText: text }).last();

// Simple app › Teams (docs/simple.md; mockups WT01–WT12, HP06, HP07).
test.describe("Simple app › Teams", () => {
  test.use({ viewport: { width: 1440, height: 1000 } });

  test("All teams lists static and dynamic teams; Coverage shows owners and helpers per company key result", async ({ page }) => {
    await page.goto("/northwind/s/teams", { waitUntil: "networkidle" });
    const list = page.getByRole("table", { name: "Teams" });
    await expect(list.getByText("Partner launch")).toBeVisible();
    await expect(list.getByText("Dynamic").first()).toBeVisible();
    await noSeriousA11y(page);
    await shot(page, "all");
    await page.getByRole("tab", { name: "Coverage" }).click();
    await expect(page).toHaveURL(/view=coverage/);
    await expect(page.getByTestId("coverage").getByText("German revenue")).toBeVisible();
    await expect(page.getByTestId("coverage").getByText("Owner").first()).toBeVisible();
    await shot(page, "coverage");
  });

  test("a team space shows its part of the company strategy and its lifecycle", async ({ page }) => {
    await page.goto("/northwind/s/teams", { waitUntil: "networkidle" });
    await page.getByRole("table", { name: "Teams" }).getByText("Partner launch").click();
    await expect(page.getByRole("heading", { name: "Partner launch", level: 1 })).toBeVisible();
    await expect(page.getByTestId("lifecycle")).toContainText("Running");
    await expect(page.getByText("Our part of the company strategy")).toBeVisible();
    await expect(page.getByRole("table", { name: "Company key results we own or help with" }).getByText("Partner-sourced pipeline")).toBeVisible();
    await noSeriousA11y(page);
    await shot(page, "space");
  });

  test("standup, rhythm, backlog and charter write with a toast", async ({ page }) => {
    await page.goto("/northwind/s/teams", { waitUntil: "networkidle" });
    await page.getByRole("table", { name: "Teams" }).getByText("Partner launch").click();
    await page.waitForURL(/\/s\/teams\/[^?]+$/);
    const base = page.url();

    await page.goto(`${base}?tab=standup`, { waitUntil: "networkidle" });
    await page.getByLabel("Done").fill("Agreed the MDR scope with legal");
    await page.getByLabel("Next").fill("Publish the MDR partner offer");
    await page.getByRole("button", { name: "Post" }).click();
    await expect(toast(page, "Standup posted")).toBeVisible();
    await expect(page.getByText("Agreed the MDR scope with legal")).toBeVisible();

    await page.goto(`${base}?tab=rhythm`, { waitUntil: "networkidle" });
    await page.getByLabel("New commitment").fill("Partner pricing sheet v2");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(toast(page, /Partner pricing sheet v2/)).toBeVisible();
    await page.getByLabel("Status Partner pricing sheet v2").selectOption("kept");
    await expect(toast(page, "Partner pricing sheet v2: Kept")).toBeVisible();
    await shot(page, "rhythm");

    await page.goto(`${base}?tab=backlog`, { waitUntil: "networkidle" });
    await page.getByLabel("New item").fill("Partner newsletter");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.locator('[data-column="next"]').getByText("Partner newsletter")).toBeVisible();
    await shot(page, "backlog");

    await page.goto(`${base}?tab=charter`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Purpose").fill("This team exists to make partners our main route into mid-market.");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(toast(page, /Charter saved/)).toBeVisible();
    await expect(page.getByText("This team exists to make partners our main route into mid-market.")).toBeVisible();
  });
});
