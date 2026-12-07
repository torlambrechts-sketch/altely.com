import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/README.md rule 2: clicking an item highlights it and opens its detail drawer (prototype S.sel / S.drawer).
test.describe("item drawer", () => {
  test("a Plan row opens the drawer: highlight, tabs, children, pace, drill-down, double size, Esc", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    const row = page.locator('tr[data-item^="pillar:"]').first();
    const name = (await row.locator("td").first().innerText()).replace(/^PILLAR\s*/i, "").trim();
    await row.click();
    await expect(page).toHaveURL(/open=pillar%3A|open=pillar:/);
    await expect(row).toHaveAttribute("data-selected", "true");
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText(name);
    await expect(drawer.getByRole("heading", { level: 2 })).toBeFocused();
    await expect(drawer.getByRole("tab", { name: /Objectives/ })).toBeVisible();
    await expect(drawer.getByText("Progress vs pace")).toBeVisible();
    await expect(drawer.getByTestId("drawer-children").getByRole("button").first()).toBeVisible();
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/drawer-pillar.png" });
    // Reload keeps it open.
    await page.reload();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText(name);
    // Drill into a child objective, then back up through the trail.
    const child = drawer.getByTestId("drawer-children").locator("li button").first();
    const childName = (await child.locator("span span").first().innerText()).trim();
    await child.click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText(childName);
    await drawer.getByRole("navigation", { name: "Where it sits" }).getByRole("button", { name }).click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText(name);
    // Key results tab lists them.
    await drawer.getByRole("tab", { name: /Key results/ }).click();
    await expect(drawer.locator("li").first()).toBeVisible();
    // Double size.
    await drawer.getByRole("button", { name: "Double size" }).click();
    await expect(drawer).toHaveClass(/880px/);
    await page.screenshot({ path: "e2e/screenshots/drawer-wide.png" });
    // Esc closes; the URL forgets it.
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(page).not.toHaveURL(/open=/);
  });

  test("Edit in the drawer opens the item editor; saving updates the drawer", async ({ page }) => {
    await page.goto("/northwind/strategy/plan");
    await page.locator('tr[data-item^="key_result:"]').first().click();
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await expect(drawer.getByRole("heading", { level: 2 })).toBeVisible();
    await drawer.getByRole("button", { name: "Edit" }).first().click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Current").fill("3.1");
    await d.getByRole("button", { name: "Save" }).click();
    await expect(d).toBeHidden();
    await expect(drawer).toContainText("3.1");
    // Undo so the demo plan stays live for the other tests.
    await page.getByRole("status").getByRole("button", { name: "Undo" }).first().click();
    await expect(page.getByTestId("plan-badge")).toHaveText(/^Live/);
  });
});
