import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe("wave 1", () => {
  test("switching the top bar to Sales & Marketing on Home shows its Department dashboard", async ({ page }) => {
    await page.goto("/northwind");
    await expect(page).toHaveURL(/tab=organization/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Northwind Group");
    await shot(page, "home-organization");
    await noSeriousA11y(page);

    await page.getByRole("button", { name: /Switch to/ }).click();
    await page.getByRole("option", { name: /Sales & Marketing/ }).click();
    await expect(page).toHaveURL(/unit=/);
    await expect(page).toHaveURL(/tab=department/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales & Marketing");
    await expect(page.getByText("Home · Department")).toBeVisible();
    await page.locator('[data-box="dash-department"]').getByRole("tab", { name: "Teams" }).click();
    await expect(page.locator('[data-box="dash-department"] table').first().locator("tbody tr")).toHaveCount(3);
    await expect(page.getByRole("tab", { name: "Department", selected: true })).toBeVisible();
    await expect(page.getByTestId("unit-switch-current")).toHaveText("Sales & Marketing");
    await shot(page, "home-department");

    // The unit stays when moving to another page.
    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/settings\/organization\?unit=/);
    await expect(page.getByTestId("unit-switch-current")).toHaveText("Sales & Marketing");
  });

  test("two lists on one page each have their own search and filter", async ({ page }) => {
    await page.goto("/northwind/settings/organization");
    const units = page.locator('[data-box="org-structure-units"]');
    const people = page.locator('[data-box="org-structure-people"]');
    await expect(units.getByText("13 shown")).toBeVisible();
    await expect(people.getByText("15 shown")).toBeVisible();
    await shot(page, "settings-structure");
    await noSeriousA11y(page);

    await units.getByPlaceholder("Search units and leads").fill("Finance");
    await expect(units.getByText("1 shown")).toBeVisible();
    await expect(people.getByText("15 shown")).toBeVisible();

    await people.getByRole("button", { name: /Filter/ }).click();
    await page.getByRole("combobox", { name: "Status" }).selectOption({ label: "Invited" });
    await page.keyboard.press("Escape");
    await expect(people.getByText("3 shown")).toBeVisible();
    await expect(units.getByText("1 shown")).toBeVisible();
  });

  test("add, delete and undo a unit; change a role", async ({ page }) => {
    await page.goto("/northwind/settings/organization?tab=teams");
    await expect(page.getByRole("tab", { name: /Teams/, selected: true })).toBeVisible();
    await page.getByRole("button", { name: "+ Add unit" }).click();
    await page.getByLabel("Name").fill("Customer Success");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Customer Success added");
    await expect(page.getByRole("cell", { name: "Customer Success", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Delete Customer Success" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("status")).toContainText("Customer Success deleted");
    await expect(page.getByRole("cell", { name: "Customer Success", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Undo" }).last().click();
    await expect(page.getByRole("cell", { name: "Customer Success", exact: true })).toBeVisible();

    await page.goto("/northwind/settings/organization?tab=users");
    await page.getByRole("combobox", { name: "Role: Kari N." }).selectOption({ label: "Strategy owner" });
    await expect(page.getByRole("status")).toContainText("Kari N. is now Strategy owner");
    await page.reload();
    await expect(page.getByRole("combobox", { name: "Role: Kari N." })).toHaveValue(/.+/);
    await expect(page.getByRole("combobox", { name: "Role: Kari N." }).locator("option:checked")).toHaveText("Strategy owner");
    await shot(page, "settings-users");
  });

  test("every page in the navigation opens on the shared layout", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/northwind/home");
    for (const mod of ["Strategy", "Map", "Work", "Meetings", "Templates", "Settings", "Home"]) {
      await page.locator(`nav a[title="${mod}"]`).click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await shot(page, `module-${mod.toLowerCase()}`);
    }
    for (const tab of ["Team", "My dashboard", "Inbox", "My goals"]) {
      await page.getByRole("tablist").first().getByRole("tab", { name: new RegExp(`^${tab}( \\d+)?$`) }).click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await shot(page, `home-${tab.toLowerCase().replace(" ", "-")}`);
    }
    expect(errors).toEqual([]);
  });

  test("collapsed boxes are remembered per person", async ({ page }) => {
    await page.goto("/northwind/settings/organization?tab=departments");
    const box = page.locator('[data-box="org-departments-units"]');
    await box.getByRole("button", { name: "Collapse" }).click();
    await expect(box.getByRole("table")).toHaveCount(0);
    await page.waitForTimeout(300);
    await page.reload();
    await expect(box.getByRole("table")).toHaveCount(0);
    await box.getByRole("button", { name: "Expand" }).click();
    await expect(box.getByRole("table")).toBeVisible();
  });
});
