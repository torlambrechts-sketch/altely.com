import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const drawer = (page: Page) => page.getByRole("complementary", { name: "Selected item" });

// docs/parity/strategy-foundation.md: msel, view, fndtab, open, cbx, wkv, fedit, cbx2, fte, pfgo, shout.
test.describe.serial("parity · Strategy › Foundation", () => {
  test("journey overview, overview tab with paragraph, feed, tiles and attention; sidebar pillars and next ritual", async ({ page }) => {
    await page.goto("/northwind/strategy/foundation", { waitUntil: "networkidle" });
    await expect(page.getByTestId("overview-summary")).toHaveText(/Ambition 2029 · \d+ % of the way from baseline/);
    const j = page.getByTestId("foundation-journey");
    await expect(j.getByRole("img", { name: /Journey from the baseline/ })).toBeVisible();
    await expect(j.locator('[data-stop="now"]')).toContainText("% of the way to the ambition");
    await expect(j).toContainText(/initiatives moving us/);
    await expect(page.getByTestId("foundation-overview")).toContainText("The strategy in one paragraph");
    await expect(page.getByTestId("foundation-tiles").locator("[data-tile]")).toHaveCount(5);
    await expect(page.getByTestId("foundation-attention")).toContainText("needs a vote");
    await expect(page.getByRole("tab", { name: /Pillars\s*· 1 off/ })).toBeVisible();
    await expect(page.locator('[data-widget="pillars"]')).toContainText("All pillars");
    await expect(page.locator('[data-widget="next-ritual"]')).toContainText("Next ·");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/strategy-foundation.png", fullPage: true });
  });

  test("cbx2 double size; msel feed opens a key result; fndtab tiles switch tabs; open pillar; statuses; wkv; shout", async ({ page }) => {
    await page.goto("/northwind/strategy/foundation", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Double size/ }).click();
    await expect(page.locator('[data-box="foundation-journey"]')).toContainText("Key numbers");
    await page.getByRole("button", { name: "Normal size" }).click();
    await page.getByTestId("foundation-feed").locator("li").first().click();
    await expect(drawer(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByTestId("foundation-tiles").locator('[data-tile="wtp"]').click();
    await expect(page).toHaveURL(/tab=wtp/);
    await expect(page.locator('[data-box="foundation"]')).toContainText("Off track");
    await expect(page.locator('[data-box="foundation"]')).toContainText("Respected");
    await page.getByRole("tab", { name: /^Pillars/ }).click();
    await page.locator('[data-box="foundation"] tbody tr').first().click();
    await expect(drawer(page).getByRole("heading", { level: 2 })).toHaveText("Win mid-market managed services");
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: /^Values and guardrails/ }).click();
    await expect(page.locator('[data-box="foundation"]')).toContainText("Breached");
    await expect(page.getByRole("button", { name: "Give a shout-out" })).toBeVisible();
    await page.getByRole("tab", { name: "History" }).click();
    await page.getByRole("tab", { name: "Compare" }).click();
  });

  test("fedit: the pencil opens the editor; pfgo: a sidebar pillar opens the plan filtered to it", async ({ page }) => {
    await page.goto("/northwind/strategy/foundation", { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Edit foundation" }).click();
    await expect(page.locator('[data-box="foundation"]').getByRole("button", { name: "Save" })).toBeVisible();
    await page.locator('[data-box="foundation"]').getByRole("button", { name: "Cancel" }).click();
    await page.locator('[data-widget="pillars"]').getByRole("link", { name: /Security at the core/ }).click();
    await expect(page).toHaveURL(/strategy\/plan\?pillar=/);
  });
});
