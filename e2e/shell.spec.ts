import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/screens/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("demo shell and organization settings", () => {
  test("the demo opens on an empty Home", async ({ page }) => {
    await page.goto("/northwind");
    await expect(page).toHaveURL(/\/northwind\/home/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome, Tor");
    await expect(page.getByText("Nothing is built here yet")).toBeVisible();
    await shot(page, "home");
    await noSeriousA11y(page);
  });

  test("Settings lists the demo units and people", async ({ page }) => {
    await page.goto("/northwind/settings/organization");
    await expect(page.getByRole("row", { name: /^Security Operations Department/ })).toBeVisible();
    await shot(page, "settings-structure");
    await noSeriousA11y(page);
    await page.getByRole("tab", { name: /Users/ }).click();
    await expect(page).toHaveURL(/tab=users/);
    await expect(page.getByRole("row", { name: /^Marta O\./ })).toBeVisible();
    await shot(page, "settings-users");
  });

  test("add a unit, delete it, and undo the delete", async ({ page }) => {
    await page.goto("/northwind/settings/organization?tab=teams");
    await page.getByRole("button", { name: "+ Add unit" }).first().click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Name").fill("Data Platform");
    await d.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Data Platform added")).toBeVisible();
    await expect(page.getByRole("row", { name: /^Data Platform/ })).toBeVisible();

    await page.getByRole("button", { name: "Delete Data Platform" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByText("Data Platform deleted")).toBeVisible();
    await expect(page.getByRole("row", { name: /^Data Platform/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(page.getByRole("row", { name: /^Data Platform/ })).toBeVisible();
  });
});

test.describe("templates", () => {
  test("a row opens the detail drawer; Escape closes it", async ({ page }) => {
    await page.goto("/northwind/settings/organization?tab=users");
    await page.getByRole("row", { name: /^Marta O\./ }).getByText("marta@northwind.example").click();
    const drawer = page.locator("[data-drawer]");
    await expect(drawer.getByRole("heading", { name: "Marta O." })).toBeVisible();
    await expect(drawer).toContainText("Sales & Marketing");
    await expect(page).toHaveURL(/open=person%3A/);
    await expect(page.getByRole("row", { name: /^Marta O\./ })).toHaveAttribute("data-selected", "true");
    await shot(page, "drawer-person");
    await noSeriousA11y(page);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(page).not.toHaveURL(/open=/);
  });

  test("the UI catalogue matches its baseline", async ({ page }) => {
    await page.goto("/northwind/dev/ui");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("UI catalogue");
    await noSeriousA11y(page);
    await expect(page.locator("main")).toHaveScreenshot("catalogue.png", { maxDiffPixelRatio: 0.01 });
    await page.getByRole("tab", { name: "Board" }).last().click();
    await page.getByText("Data platform").click();
    await expect(page.locator("[data-drawer]").getByRole("heading", { name: "Data platform" })).toBeVisible();
  });
});
