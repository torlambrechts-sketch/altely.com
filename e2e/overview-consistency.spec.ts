import { test, expect } from "@playwright/test";

// One overview everywhere: the navy box sits right under the heading; hide/show (and double size where there is more) are in the heading.
const PAGES: [string, boolean][] = [
  ["home", true], ["home?tab=team", true], ["home?tab=department", true], ["home?tab=organization", true], ["inbox", false],
  ["strategy/foundation", false], ["strategy/tree", false], ["strategy/plan", true], ["strategy/check-ins", false], ["strategy/health", false], ["strategy/builder", false],
];

test.describe.serial("overview boxes are the same on every page", () => {
  for (const [route, double] of PAGES) {
    test(route, async ({ page }) => {
      await page.goto(`/northwind/${route}`, { waitUntil: "networkidle" });
      const controls = page.locator("[data-overview-controls]");
      await expect(controls).toHaveCount(1);
      await expect(controls.getByTestId("overview-summary")).not.toBeEmpty();
      await expect(controls.getByRole("button", { name: /^Double size/ })).toHaveCount(double ? 1 : 0);
      const key = await controls.getAttribute("data-overview-controls");
      const box = page.locator(`section[data-box="${key}"]`);
      await expect(box).toBeVisible();
      await expect(box).toHaveClass(/bg-navy/);
      await controls.getByRole("button", { name: "Hide overview" }).click();
      await expect(box).toHaveCount(0);
      await page.waitForLoadState("networkidle");
      await controls.getByRole("button", { name: "Show overview" }).click();
      await expect(box).toBeVisible();
      await page.waitForLoadState("networkidle");
    });
  }
});
