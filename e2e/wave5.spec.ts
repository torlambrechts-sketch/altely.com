import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} — ${n.failureSummary?.split("\n").slice(1, 2).join("")}`).join(" | ")}`)).toEqual([]);
}

test.describe.serial("wave 5", () => {
  test("Plan Timeline and Columns keep the same items and filters as Outline", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.getByPlaceholder("Search the plan").fill("Germany");
    await expect(page.locator("tr", { hasText: "Germany 90-day plan" })).toBeVisible();
    await expect(page.locator("tr", { hasText: "Make MDR the default in every deal" })).toHaveCount(0);
    const views = page.getByRole("tablist", { name: "Plan view" });
    await views.getByRole("tab", { name: "Timeline", exact: true }).click();
    await expect(page).toHaveURL(/view=timeline/);
    await expect(page.getByPlaceholder("Search the plan")).toHaveValue("Germany");
    const tl = page.getByRole("table", { name: "Timeline" });
    await expect(tl.getByRole("row", { name: /Germany 90-day plan/ })).toBeVisible();
    await expect(tl.getByRole("row", { name: /Make MDR the default/ })).toHaveCount(0);
    await expect(tl.getByRole("row", { name: /Win mid-market managed services/ })).toBeVisible();
    await expect(tl.getByRole("columnheader").nth(1)).toContainText("Oct");
    await shot(page, "plan-timeline");
    await views.getByRole("tab", { name: "Columns", exact: true }).click();
    // One column per pillar (earlier tests may have removed one from the demo plan).
    await expect(page.locator('[data-column]')).toHaveCount(await page.locator('[data-box="plan-overview"] li').count());
    await expect(page.locator('[data-card="Grow managed-services revenue in DACH"]')).toBeVisible();
    await expect(page.locator('[data-card="Make MDR the default in every deal"]')).toHaveCount(0);
    await page.getByPlaceholder("Search the plan").fill("");
    await expect(page.locator('[data-column]').first()).toContainText("Win mid-market managed services");
    await shot(page, "plan-columns");
    await noSeriousA11y(page);
  });

  test("Map › Dependencies and risks: a blocked objective drills down to its blocker and owner", async ({ page }) => {
    await page.goto("/northwind/map/risks");
    await shot(page, "map-risks");
    await noSeriousA11y(page);
    // The blocker drill-down now lives in the Objective map: the blocker sits beside the objective, labelled "Blocks this", with its owner.
    await page.goto("/northwind/map/objectives");
    const blocker = page.locator('[data-map-node="Pricing review with finance"]');
    await expect(blocker).toContainText("Blocks this");
    await expect(blocker).toContainText("JH");
  });

  test("Map pages and the Strategy builder open", async ({ page }) => {
    for (const [path, text] of [["map/plans", "Sales & Marketing"], ["map/objectives", "German revenue"], ["map/viewer", "German revenue"], ["map/risks", "SOC automation"], ["map/cascade", "Ambition"], ["map/contributions", "Make MDR the default in every deal"], ["strategy/builder?view=all", "Every objective has an initiative moving it"]] as const) {
      await page.goto(`/northwind/${path}`);
      await expect(page.locator("main")).toContainText(text);
    }
    await shot(page, "strategy-builder");
  });

  test("changing the framework pack renames levels everywhere and deletes nothing", async ({ page }) => {
    await page.goto("/northwind/strategy/plan?view=list");
    const before = await page.getByRole("table", { name: "Plan" }).locator("tbody tr").count();
    await page.goto("/northwind/settings/frameworks");
    await page.getByRole("button", { name: "Use Balanced Scorecard" }).click();
    await expect(page.getByRole("status")).toContainText("Switched to Balanced Scorecard");
    await expect(page.locator("[data-pack=bsc]")).toContainText("Active");
    await shot(page, "frameworks");
    await page.goto("/northwind/strategy/plan");
    await expect(page.getByText("Perspective", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Strategic objective", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Measure", { exact: true }).first()).toBeVisible();
    await page.goto("/northwind/strategy/foundation");
    await expect(page.getByRole("tab", { name: "Perspectives" })).toBeVisible();
    await page.goto("/northwind/strategy/plan?view=list");
    await expect(page.getByRole("table", { name: "Plan" }).locator("tbody tr")).toHaveCount(before);
    await page.goto("/northwind/settings/frameworks");
    await page.getByRole("button", { name: "Use Betelos (custom)" }).click();
    await expect(page.locator("[data-pack=betelos]")).toContainText("Active");
  });
});
