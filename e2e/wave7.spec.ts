import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png`, fullPage: true });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function actAs(page: Page, name: string) {
  await page.getByRole("button", { name: /Signed in as/ }).click();
  await page.getByRole("menuitem", { name: new RegExp(name) }).click();
  await expect(page.getByRole("button", { name: new RegExp(`Signed in as ${name}`) })).toBeVisible();
}

test.describe.serial("wave 7", () => {
  test("add a risk with likelihood and impact: score and matrix update, sorted by score", async ({ page }) => {
    await page.goto("/northwind/meetings/risks");
    await noSeriousA11y(page);
    await shot(page, "governance-risks");
    await page.getByRole("button", { name: "+ Risk" }).click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Risk", { exact: true }).fill("Data centre outage in Frankfurt");
    await d.getByLabel("Likelihood").selectOption("5");
    await d.getByLabel("Impact").selectOption("5");
    await d.getByRole("button", { name: "Add risk" }).click();
    await expect(d).toBeHidden();
    const rows = page.locator('[data-box="risks"] tbody tr');
    await expect(rows.first()).toContainText("Data centre outage in Frankfurt");
    await expect(rows.first().locator("[data-score]")).toHaveText("25");
    const scores = await page.locator('[data-box="risks"] tbody [data-score]').allTextContents();
    expect(scores.map(Number)).toEqual([...scores.map(Number)].sort((a, b) => b - a));
    // Re-score it: the score and its matrix position change.
    await page.locator('[data-risk="Data centre outage in Frankfurt"]').click();
    await page.getByRole("dialog").getByLabel("Impact").selectOption("2");
    await expect(page.getByRole("dialog").locator("[data-score]")).toHaveText("10");
    await page.getByRole("dialog").getByRole("button", { name: "Close", exact: true }).last().click();
    await page.getByRole("tab", { name: "Heat map" }).click();
    await expect(page.locator('[data-cell="5-2"]').getByRole("button", { name: /Data centre outage in Frankfurt/ })).toBeVisible();
    await shot(page, "governance-risk-heat");
  });

  test("build a board pack from a report template; reads are tracked per director", async ({ page }) => {
    await page.goto("/northwind/meetings/report-templates");
    await noSeriousA11y(page);
    await shot(page, "governance-report-templates");
    await page.getByRole("button", { name: "Use template Board pack — PE operating review" }).click();
    const opt = await page.getByRole("dialog").locator("option", { hasText: "Q3 results" }).getAttribute("value");
    await page.getByRole("dialog").getByLabel("Board meeting").selectOption(opt!);
    await page.getByRole("dialog").getByRole("button", { name: "Create" }).click();
    await expect(page).toHaveURL(/\/meetings\/board-packs\/[0-9a-f-]{36}/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Board pack — Board review — Q3 results");
    // Sections come from the template, in its order.
    await expect(page.locator("[data-edit-section]")).toHaveCount(7);
    expect(await page.locator("[data-edit-section]").evaluateAll((els) => els.map((e) => e.getAttribute("data-edit-section")))).toEqual(["exec", "vcp", "fin", "kpi", "risks", "res", "asks"]);
    await expect(page.locator('article [data-section="vcp"]')).toContainText("Value-creation plan");
    await page.getByRole("button", { name: "Send to directors" }).click();
    await expect(page.locator("[data-pack-status]")).toHaveText(/Sent/);
    await expect(page.locator('[data-reader="Ben R."]')).toHaveAttribute("data-read", "false");
    await noSeriousA11y(page);
    await shot(page, "governance-pack-editor");
    const url = page.url();
    // Ben R. (chair) opens the director view: his read is recorded.
    await actAs(page, "Ben R.");
    await page.goto(url);
    await page.getByRole("tab", { name: "Director view" }).click();
    await expect(page.locator('[data-reader="Ben R."]')).toHaveAttribute("data-read", "true");
    await expect(page.locator('[data-reader="Ingrid D."]')).toHaveAttribute("data-read", "false");
    await shot(page, "governance-pack-director");
    await actAs(page, "Tor L.");
    await page.goto("/northwind/meetings/board-packs");
    await expect(page.locator('[data-card="Board pack — Board review — Q3 results"]').first()).toBeVisible();
    await noSeriousA11y(page);
    await shot(page, "governance-board-packs");
  });

  test("publish an investor update: status Published, listed for its month", async ({ page }) => {
    await page.goto("/northwind/meetings/investor-updates");
    await noSeriousA11y(page);
    await page.locator('[data-update="December 2026"]').click();
    await page.getByLabel("Highlights").fill("Budget frame for 2027 agreed with management.");
    await page.getByLabel("Lowlights").click();
    await expect(page.getByRole("article", { name: "Preview" })).toContainText("Budget frame for 2027 agreed with management.");
    await page.getByRole("button", { name: /Publish to 14 investors/ }).click();
    const row = page.locator('[data-box="investor-updates"] tr', { hasText: "December 2026" });
    await expect(row).toContainText("Published");
    await shot(page, "governance-investor-updates");
    await page.goto("/northwind/meetings/committees");
    await expect(page.locator('[data-director="Ingrid D."]')).toBeVisible();
    await expect(page.locator('[data-card="Audit & risk committee"]')).toContainText("Chair: Elin D.");
    await noSeriousA11y(page);
    await shot(page, "governance-committees");
  });
});
