import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const drawer = (page: Page) => page.getByRole("complementary", { name: "Selected item" });

// docs/parity/home-tab-team.md, home-tab-department.md, home-tab-organization.md
test.describe.serial("parity · Home › Team, Department, Organization", () => {
  test("Team: overview, tiles, dteamset, osel, msel, hdtab, spgo, wsgo", async ({ page }) => {
    await page.goto("/northwind/home?tab=team", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Partner channel");
    await expect(page.getByTestId("home-overview")).toContainText("Work items overdue");
    await expect(page.getByTestId("unit-tiles")).toContainText("Meetings · 14 days");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/home-tab-team.png", fullPage: true });
    // msel: a line in the overview opens the drawer.
    await page.getByTestId("home-overview").locator("[data-answer=atRisk] button").first().click();
    await expect(drawer(page)).toBeVisible();
    await page.keyboard.press("Escape");
    // hdtab: Key results, Work (sprints and workspaces), Check-ins, People.
    const dash = page.locator('[data-box="dash-team"]');
    await dash.getByRole("tab", { name: "Key results" }).click();
    await dash.locator("[data-item^='key_result:']").first().click();
    await expect(drawer(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await dash.getByRole("tab", { name: "Check-ins" }).click();
    await expect(dash).toContainText("key results updated");
    await dash.getByRole("tab", { name: "People" }).click();
    await expect(dash.locator("tbody tr").first()).toBeVisible();
    // dteamset: switch the team.
    await page.getByRole("combobox", { name: "Team" }).selectOption({ label: "Growth DACH" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Growth DACH");
    await expect(page).toHaveURL(/unit=/);
    // spgo / wsgo: sprint and workspace cards.
    await page.locator('[data-box="dash-team"]').getByRole("tab", { name: "Work" }).click();
    await page.locator('[data-box="dash-team"]').getByRole("button", { name: /Sprint/ }).first().click();
    await expect(page).toHaveURL(/work\/sprints\?sprint=/);
    await page.goBack();
    await page.locator('[data-box="dash-team"]').getByRole("button", { name: /Germany market entry/ }).click();
    await expect(page).toHaveURL(/work\/workspaces\/[0-9a-f-]{36}/);
    // osel: the lead chip opens the person.
    await page.goto("/northwind/home?tab=team", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /Emma B\. · \d+ people/ }).click();
    await expect(page).toHaveURL(/goals\?p=/);
  });

  test("Department: Teams table opens a team; Initiatives and work; cbx2", async ({ page }) => {
    await page.goto("/northwind/home?tab=department", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales & Marketing");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/home-tab-department.png", fullPage: true });
    await page.getByRole("button", { name: /^Double size/ }).click();
    await expect(page.locator('[data-box="ov-dept"]')).toHaveAttribute("data-size", "double");
    await page.getByRole("button", { name: "Normal size" }).click();
    const dash = page.locator('[data-box="dash-department"]');
    await expect(async () => {
      await dash.getByRole("tab", { name: "Initiatives and work" }).click();
      await expect(dash.getByTestId("work-groups")).toBeVisible({ timeout: 2000 });
    }).toPass();
    await dash.getByRole("tab", { name: "Teams" }).click();
    await dash.locator("table").first().locator("tbody tr", { hasText: "Partner channel" }).click();
    await expect(page).toHaveURL(/tab=team&unit=/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Partner channel");
  });

  test("Organization: ambition, pillars, departments, governance; hide overview", async ({ page }) => {
    await page.goto("/northwind/home?tab=organization", { waitUntil: "networkidle" });
    await expect(page.getByTestId("home-overview")).toContainText("Ambition 2029");
    await expect(page.locator('[data-box="dash-organization"]')).toContainText("Pillars progress");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/home-tab-organization.png", fullPage: true });
    await page.locator('[data-item^="pillar:"]').first().click();
    await expect(drawer(page)).toBeVisible();
    await page.keyboard.press("Escape");
    const dash = page.locator('[data-box="dash-organization"]');
    await dash.getByRole("tab", { name: "Departments" }).click();
    await expect(dash.locator("tbody tr", { hasText: "Sales & Marketing" })).toBeVisible();
    await dash.getByRole("tab", { name: "Governance" }).click();
    await dash.getByRole("button", { name: "Vote" }).first().click();
    await expect(page).toHaveURL(/meetings\/actions/);
    await page.goto("/northwind/home?tab=organization", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Hide overview" }).click();
    await expect(page.locator('[data-box="ov-org"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Show overview" }).click();
    await expect(page.locator('[data-box="ov-org"]')).toBeVisible();
    await page.getByRole("button", { name: "Strategy map" }).click();
    await expect(page).toHaveURL(/map\/plans/);
  });
});
