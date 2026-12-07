import { test, expect, type Page } from "@playwright/test";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });

test.describe.serial("handover gaps: Health views, initiative override, dashboard tabs", () => {
  test("Health: Focus, Check-ins, Key result quality and Decisions", async ({ page }) => {
    await page.goto("/northwind/strategy/health");
    const view = page.getByRole("tablist", { name: "Health view" });
    await view.getByRole("tab", { name: "Focus", exact: true }).click();
    await expect(page.locator("tr", { hasText: "Germany 90-day plan" })).toBeVisible();
    await view.getByRole("tab", { name: "Check-ins", exact: true }).click();
    await expect(page.locator("tr", { hasText: "German revenue is tracking 30 points behind pace" })).toBeVisible();
    await view.getByRole("tab", { name: "Key result quality", exact: true }).click();
    await expect(page.getByText("No check-in for 14 days").first()).toBeVisible();
    await view.getByRole("tab", { name: "Decisions", exact: true }).click();
    const row = page.locator("tr", { hasText: "Offer a relocation package" });
    await expect(row).toContainText("Proposed");
    await row.getByRole("button", { name: /^Approve/ }).click();
    await expect(page.getByRole("status")).toContainText("Approved: Offer a relocation package");
    await expect(row).toContainText("Approved");
    await shot(page, "health-decisions");
  });

  test("overriding the calculated initiative status needs a reason", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.getByRole("button", { name: "Edit Partner program DACH" }).click();
    const d = page.getByRole("dialog");
    await expect(d).toContainText("Calculated status:");
    await d.getByLabel("Status").selectOption({ label: "Under review" });
    await d.getByRole("button", { name: "Save" }).click();
    await expect(d.getByRole("alert")).toHaveText("Give a reason for overriding the calculated status.");
    await d.getByLabel("Reason for overriding the calculated status").fill("Partner contract is with legal");
    await d.getByRole("button", { name: "Save" }).click();
    const r = page.locator("tr", { hasText: "Partner program DACH" });
    await expect(r).toContainText("Under review");
    await expect(r).toContainText("Override");
    await page.goto("/northwind/strategy/foundation?tab=history");
    await expect(page.locator("li[data-event=edited]", { hasText: "Partner program DACH" }).first()).toBeVisible();
  });

  test("Home dashboard tabs: Key results, Work, Check-ins, People", async ({ page }) => {
    await page.goto("/northwind/home?view=organization");
    await page.getByRole("tab", { name: "Key results", exact: true }).click();
    await expect(page).toHaveURL(/dtab=key_results/);
    await expect(page.locator('[data-box="dash-krs"] tr', { hasText: "German revenue" })).toBeVisible();
    await page.getByRole("tab", { name: "Work", exact: true }).click();
    await expect(page.locator('[data-box="dash-work"]')).toContainText("Sign Hamburg partner #1");
    await page.getByRole("tab", { name: "Check-ins", exact: true }).click();
    await expect(page.locator('[data-box="dash-checkins"] tbody tr').first()).toBeVisible();
    await page.getByRole("tab", { name: "People", exact: true }).click();
    await expect(page.locator('[data-box="home-organization-people"]')).toContainText("Marta O.");
    await shot(page, "home-dashboard-tabs");
  });
});
