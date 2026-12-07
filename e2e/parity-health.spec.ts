import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/strategy-health.md: hv, view, hraise, msel, cbx, cbx2.
test.describe.serial("parity · Strategy › Health", () => {
  test("seven scores, early warnings, check-ins per week; top warnings; hv opens a section", async ({ page }) => {
    await page.goto("/northwind/strategy/health", { waitUntil: "networkidle" });
    await expect(page.getByTestId("overview-summary")).toHaveText(/^Weakest: Learning loop · \d+ warnings$/);
    const ov = page.locator('[data-box="health-overview"]');
    for (const s of ["Focus", "Check-in discipline", "Key result quality", "Decision clarity", "Early warnings", "Priority recall", "Learning loop"]) await expect(ov.locator(`[data-pick="${s}"]`)).toBeVisible();
    await expect(page.getByTestId("health-warnings").locator("li")).toHaveCount(5);
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/strategy-health.png", fullPage: true });
    await ov.locator('[data-pick="Key result quality"]').click();
    await expect(page).toHaveURL(/s=kr/);
    await expect(page.getByRole("combobox", { name: "Section" })).toHaveValue("kr");
  });

  test("msel opens the item; hraise puts a warning on the issues list (with Undo)", async ({ page }) => {
    await page.goto("/northwind/strategy/health", { waitUntil: "networkidle" });
    const first = page.getByTestId("health-warnings").locator("li").first();
    await first.getByRole("button", { name: "Open" }).click();
    await expect(page.getByRole("complementary", { name: "Selected item" })).toBeVisible();
    await page.keyboard.press("Escape");
    await first.getByRole("button", { name: /^Add to issues/ }).click();
    await expect(page.getByRole("status")).toContainText("added to the issues list");
    await expect(first).toContainText("On the issues list");
    await page.getByText("added to the issues list").first().locator("..").getByRole("button", { name: "Undo" }).click();
    await expect(first.getByRole("button", { name: /^Add to issues/ })).toBeVisible();
  });

  test("lead/lag on key results, strategy pulse answers, retrospective", async ({ page }) => {
    await page.goto("/northwind/strategy/health?s=kr", { waitUntil: "networkidle" });
    await page.getByRole("combobox", { name: "Lead or lag for Gross margin" }).selectOption("lag");
    await expect(page.getByRole("combobox", { name: "Lead measure for Gross margin" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("saved");
    await page.getByText("Gross margin saved").first().locator("..").getByRole("button", { name: "Undo" }).click();
    await expect(page.getByRole("combobox", { name: "Lead or lag for Gross margin" })).toHaveValue("");
    await page.goto("/northwind/strategy/health?s=pulse", { waitUntil: "networkidle" });
    await expect(page.getByTestId("pulse")).toContainText("Strategy pulse · Q4 2026");
    await page.getByLabel("Priority 1").fill("Win mid-market managed services");
    await page.getByRole("button", { name: "Send answers" }).click();
    await expect(page.getByRole("status")).toContainText("Answers sent for Q4 2026");
    await page.goto("/northwind/strategy/health?s=retro", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Run retrospective" }).first().click();
    await page.getByLabel("What happened?").fill("Pricing landed two weeks late");
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Retrospective saved");
  });
});
