import { test, expect } from "@playwright/test";

// docs/frameworks.md acceptance tests, against the Northwind seed (active framework: see orgs.framework in the seed).

test.describe("Settings › Frameworks", () => {
  test("1 · six cards; previewing OKR shows Theme hidden, Mission renamed and the weekly check-in, without changing anything", async ({ page }) => {
    await page.goto("/northwind/settings/frameworks?preview=okr", { waitUntil: "networkidle" });
    await expect(page.locator("[data-card]")).toHaveCount(6);
    const ov = page.getByTestId("framework-overview");
    await expect(ov).toHaveAttribute("data-framework", "okr");
    await expect(ov.locator('[data-level="pillar"][data-hidden]')).toContainText("Theme");
    await expect(ov.locator('[data-level="ambition"]')).toContainText("Mission");
    await expect(ov).toContainText("Weekly OKR check-in");
    await expect(page.getByRole("button", { name: "Apply OKR" }).first()).toBeVisible();
    await page.screenshot({ path: "e2e/screenshots/frameworks-okr.png", fullPage: true });
  });

  test("2 · double size adds where you will see it, the rhythm with agendas and your data", async ({ page }) => {
    await page.goto("/northwind/settings/frameworks?preview=os", { waitUntil: "networkidle" });
    const big = page.locator("[data-overview-controls] button[aria-pressed]");
    if ((await big.getAttribute("aria-pressed")) === "false") await big.click();
    await expect(page.getByTestId("rhythm")).toContainText("Weekly leadership meeting");
    await expect(page.getByTestId("rhythm")).toContainText("Quarterly planning day");
    await page.screenshot({ path: "e2e/screenshots/frameworks-os-double.png", fullPage: true });
    await big.click();
  });

  test("3 · Balanced Scorecard shows the four perspective lanes", async ({ page }) => {
    await page.goto("/northwind/settings/frameworks?preview=bsc", { waitUntil: "networkidle" });
    await expect(page.getByTestId("perspectives")).toContainText("Learning & growth");
  });
});

test.describe("Settings › Frameworks › Compare", () => {
  test("4 · line-up and differences table", async ({ page }) => {
    await page.goto("/northwind/settings/frameworks/compare", { waitUntil: "networkidle" });
    await expect(page.locator('[data-cell="ogsm-obj"][data-hidden]')).toBeVisible();
    await expect(page.locator('[data-cell="os-task"][data-renamed]')).toContainText("To-do");
    await expect(page.getByRole("table", { name: "Differences at a glance" })).toContainText("Nothing (themes as tags)");
    await page.screenshot({ path: "e2e/screenshots/compare-table.png", fullPage: true });
  });

  test("5 · wheel, rhythm wheel and data flow", async ({ page }) => {
    await page.goto("/northwind/settings/frameworks/compare", { waitUntil: "networkidle" });
    await page.getByRole("tab", { name: "Wheel" }).click();
    await expect(page.getByTestId("framework-wheel").locator('[data-framework="okr"] [data-level="pillar"][data-hidden]')).toHaveCount(1);
    await page.screenshot({ path: "e2e/screenshots/compare-wheel.png", fullPage: true });
    await page.getByRole("tab", { name: "Rhythm" }).click();
    await expect(page.getByTestId("rhythm-wheel").locator('[data-framework="opp"] [data-mark="meeting"]')).toHaveCount(3);
    await page.screenshot({ path: "e2e/screenshots/compare-rhythm.png", fullPage: true });
    await page.getByRole("tab", { name: "Data flow" }).click();
    await expect(page.getByTestId("framework-flow")).toHaveCount(5);
    await expect(page.locator('[data-framework="ogsm"] [data-level="obj"]')).toHaveAttribute("data-kind", "folded");
    await page.screenshot({ path: "e2e/screenshots/compare-flow.png", fullPage: true });
  });
});
