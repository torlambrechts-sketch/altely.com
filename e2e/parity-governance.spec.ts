import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/meetings-board-packs.md, -investor-updates, -risks, -committees, -report-templates.
test.describe.serial("parity · Governance", () => {
  test("Meetings tab row has Governance, with the governance pages as a second row", async ({ page }) => {
    await page.goto("/northwind/meetings/risks", { waitUntil: "networkidle" });
    await expect(page.getByRole("tab", { name: "Governance" })).toHaveAttribute("aria-selected", "true");
    const sub = page.getByRole("tablist", { name: "Governance" });
    for (const n of ["Board packs", "Investor updates", "Risk register", "Board and committees", "Report templates"]) await expect(sub.getByRole("tab", { name: n })).toBeVisible();
    await expect(sub.getByRole("tab", { name: "Risk register" })).toHaveAttribute("aria-selected", "true");
  });

  test("Board packs: overview, next board meeting with checklist, pack cards", async ({ page }) => {
    await page.goto("/northwind/meetings/board-packs", { waitUntil: "networkidle" });
    const ov = page.locator('[data-box="packs-overview"]');
    for (const p of ["Board packs", "Decisions to vote", "Next board meetings"]) await expect(ov).toContainText(p);
    await expect(page.getByTestId("next-board")).toContainText("Board pack drafted");
    await expect(page.getByTestId("next-board").getByRole("link", { name: "Meeting" })).toBeVisible();
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/meetings-board-packs.png", fullPage: true });
  });

  test("Investor updates: month list, write and preview side by side", async ({ page }) => {
    await page.goto("/northwind/meetings/investor-updates", { waitUntil: "networkidle" });
    await expect(page.locator('[data-update="November 2026"]')).toContainText("opened by 11 of 14");
    await expect(page.getByRole("region", { name: "Preview" })).toContainText("Monthly recurring revenue");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/meetings-investor-updates.png", fullPage: true });
  });

  test("Risk register: overview by score and category; status filter", async ({ page }) => {
    await page.goto("/northwind/meetings/risks", { waitUntil: "networkidle" });
    const ov = page.locator('[data-box="risks-overview"]');
    for (const p of ["Open risks by score", "By category", "Highest risks"]) await expect(ov).toContainText(p);
    await expect(page.getByRole("combobox", { name: "Status" })).toHaveValue("open");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/meetings-risks.png", fullPage: true });
  });

  test("Report templates and committees open with their cards", async ({ page }) => {
    await page.goto("/northwind/meetings/report-templates", { waitUntil: "networkidle" });
    await expect(page.locator("[data-card]")).toHaveCount(5);
    await page.getByRole("combobox", { name: "Kind" }).selectOption("report");
    await expect(page.locator("[data-card]")).toHaveCount(3);
    await noSeriousA11y(page);
    await page.goto("/northwind/meetings/committees", { waitUntil: "networkidle" });
    await expect(page.locator('[data-card="Audit & risk committee"]')).toBeVisible();
    await noSeriousA11y(page);
  });
});
