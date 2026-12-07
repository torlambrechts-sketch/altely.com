import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const undo = (page: Page, msg: string | RegExp) => page.getByRole("status").filter({ hasText: msg }).last().getByRole("button", { name: "Undo" }).click();

// docs/parity/my-work.md: open, spgo, tdone, focus, view, ibopen, wkv, cbx, wsgo, tnew, sunew, mwmen.
test.describe.serial("parity · Work › My work", () => {
  test("Work tabs, sidebar lists, overview, ribbon and groups", async ({ page }) => {
    await page.goto("/northwind/my-work", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon), Tor$/);
    for (const tab of ["My work", "Sprints", "Workspaces", "Portfolio"]) await expect(page.getByRole("navigation").getByRole("link", { name: new RegExp(`^${tab}`) }).first()).toBeVisible();
    await expect(page.locator('[data-widget="sprints"]')).toContainText("Tor · Focus week 49");
    await expect(page.locator('[data-widget="workspaces"]')).toContainText("Germany market entry");
    await expect(page.locator('[data-widget="standup"]').getByRole("button")).toBeDisabled();
    const ov = page.locator('[data-box="my-work-overview"]');
    for (const p of ["My work by status", "Due in the next 7 days", "Overdue"]) await expect(ov).toContainText(p);
    await expect(page.getByTestId("mw-ribbon")).toContainText("Tor · Focus week 49");
    await expect(page.getByTestId("mw-ribbon")).toContainText("Germany market entry");
    await expect(page.locator('[data-group="focus"] [data-row]')).toHaveCount(2);
    await expect(page.locator('[data-group="done"]')).toContainText("Offsite follow-up memo");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/my-work.png", fullPage: true });
  });

  test("focus star, complete and quick add write with Undo; a row opens the drawer", async ({ page }) => {
    await page.goto("/northwind/my-work", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Add Approve licence renegotiation mandate to today's focus" }).click();
    await expect(page.locator('[data-group="focus"]')).toContainText("Approve licence renegotiation mandate");
    await undo(page, /saved/);
    await expect(page.locator('[data-group="focus"] [data-row]')).toHaveCount(2);
    await page.getByRole("checkbox", { name: "Complete Approve licence renegotiation mandate" }).click();
    await expect(page.locator('[data-group="done"]')).toContainText("Approve licence renegotiation mandate");
    await undo(page, /saved/);
    await expect(page.locator('[data-group="done"]')).not.toContainText("Approve licence renegotiation mandate");
    await page.getByLabel("New item").fill("Draft the Q1 town hall");
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-group="none"]')).toContainText("Draft the Q1 town hall");
    await undo(page, /added/);
    await expect(page.locator('[data-row="Draft the Q1 town hall"]')).toHaveCount(0);
    await page.locator('[data-row="Board pack: Q4 strategy status"] b').click();
    await expect(page).toHaveURL(/open=task/);
  });

  test("views, viewing as, mentions toggle and + New task", async ({ page }) => {
    await page.goto("/northwind/my-work", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /mentions/ }).click();
    await expect(page.locator('[data-group="mentions"]')).toHaveCount(0);
    await page.getByRole("button", { name: "+ New task" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "Kanban" }).click();
    await expect(page).toHaveURL(/view=kanban/);
    await expect(page.locator('[data-task="Board pack: Q4 strategy status"]')).toBeVisible();
    await page.getByRole("combobox", { name: "Viewing as" }).selectOption({ label: "Paul W." });
    await expect(page).toHaveURL(/as=/);
    await expect(page.locator('[data-task="Board pack: Q4 strategy status"]')).toHaveCount(0);
  });
});
