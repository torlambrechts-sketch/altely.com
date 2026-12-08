import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const undo = (page: Page, msg: string | RegExp) => page.getByRole("status").filter({ hasText: msg }).last().getByRole("button", { name: "Undo" }).click();

// docs/parity/work-sprints.md, work-workspaces.md, work-portfolio.md.
test.describe.serial("parity · Work", () => {
  test("Sprints: overview, cards by status with health and strategy chips, views, new sprint (Undo)", async ({ page }) => {
    await page.goto("/northwind/work/sprints", { waitUntil: "networkidle" });
    const ov = page.locator('[data-box="sprints-overview"]');
    for (const p of ["Sprints by status", "Active sprint progress", "Delivered vs committed"]) await expect(ov).toContainText(p);
    const card = page.locator('[data-sprint="Growth DACH · Sprint 23"]').first();
    await expect(card).toContainText("10/41 pts");
    await expect(card).toContainText("German revenue");
    await card.getByRole("button", { name: /German revenue/ }).click();
    await expect(page).toHaveURL(/open=key_result/);
    await page.keyboard.press("Escape");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/work-sprints.png", fullPage: true });
    await page.getByRole("button", { name: "+ New sprint" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill("Growth DACH · Sprint 26");
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(page.locator('[data-sprint="Growth DACH · Sprint 26"]')).toBeVisible();
    await undo(page, /added/);
    await expect(page.locator('[data-sprint="Growth DACH · Sprint 26"]')).toHaveCount(0);
    for (const v of ["List", "Kanban", "Timeline"]) await page.getByRole("tab", { name: v }).click();
    await expect(page.getByTestId("sprint-timeline")).toContainText("SOC Engineering");
  });

  test("Workspaces: overview with milestones, cards with next milestone, last update and links", async ({ page }) => {
    await page.goto("/northwind/work/workspaces", { waitUntil: "networkidle" });
    await expect(page.locator('[data-box="workspaces-overview"]')).toContainText("First two partner agreements signed");
    const de = page.locator('[data-workspace="Germany market entry"]');
    await expect(de).toContainText("Next milestone: First two partner agreements signed");
    await expect(de).toContainText("Last update 27 Nov by Paul W.");
    await expect(de).toContainText("Sprint 23");
    await expect(de).toContainText("DACH pipeline value");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/work-workspaces.png", fullPage: true });
    await page.getByRole("tab", { name: "Kanban" }).click();
    await expect(page.locator('[data-workspace="Germany market entry"]')).toBeVisible();
  });

  test("Portfolio: gates waiting, approve with Undo, health dots, milestones, Proposed switch", async ({ page }) => {
    await page.goto("/northwind/work/portfolio", { waitUntil: "networkidle" });
    const ap = page.getByTestId("pf-approvals");
    await expect(ap.locator("[data-gate]")).toHaveCount(3);
    await expect(page.locator('[data-portfolio="Germany market entry"] [data-health]')).toHaveAttribute("data-health", "on,off,risk,risk");
    await expect(page.locator('[data-row] [data-milestone^="Hamburg go-live"]')).toHaveCount(1);
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/work-portfolio.png", fullPage: true });
    await ap.locator('[data-gate="NIS2 compliance service"]').getByRole("button", { name: "Approve" }).click();
    await expect(ap.locator("[data-gate]")).toHaveCount(2);
    await undo(page, /Gate approved/);
    await expect(ap.locator("[data-gate]")).toHaveCount(3);
    await page.getByRole("switch", { name: "Proposed" }).click();
    await expect(page).toHaveURL(/proposed=out/);
  });
});
