import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const list = (page: Page) => page.locator('[data-box="check-ins"]');

// docs/parity/strategy-check-ins.md: open, ckOpen, ckR, view, ckOwner, ovf, wsgo, cbx, vseg, cbx2.
test.describe.serial("parity · Strategy › Check-ins", () => {
  test("objectives and initiatives by pillar with flags; overview; what changed (diagram, slips, board)", async ({ page }) => {
    await page.goto("/northwind/strategy/check-ins", { waitUntil: "networkidle" });
    await expect(page.getByTestId("overview-summary")).toHaveText(/% checked in · due Friday 4 December/);
    await expect(list(page).locator('[data-group]')).toHaveCount(4);
    await expect(list(page)).toContainText("Behind pace");
    await expect(page.locator('[data-chart="status-flow"]')).toBeVisible();
    await expect(page.locator('[data-chart="slips"]')).toContainText("Analyst hiring plan");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/strategy-check-ins.png", fullPage: true });
    await page.getByTestId("ck-changed").getByRole("tab", { name: "Board" }).click();
    await expect(page.getByTestId("ck-changed")).toContainText("Got worse");
  });

  test("ckR, ckOwner and ovf filter the list from the overview; open; cbx2", async ({ page }) => {
    await page.goto("/northwind/strategy/check-ins", { waitUntil: "networkidle" });
    await page.getByTestId("ck-focus").getByRole("button", { name: /Off track/ }).click();
    await expect(page).toHaveURL(/ck=off/);
    await expect(list(page).locator("[data-ck]")).toHaveCount(2);
    await page.locator('[data-box="ck-overview"]').getByRole("button", { name: /Got worse/ }).click();
    await expect(page).toHaveURL(/mv=worse/);
    await expect(list(page).locator("[data-ck]")).toHaveCount(4);
    await page.locator('[data-box="ck-overview"]').getByRole("button", { name: /Got worse/ }).click();
    await expect(page).not.toHaveURL(/mv=/);
    await page.locator('[data-box="ck-overview"] [data-pick="Marta O."]').click();
    await expect(page).toHaveURL(/owner=/);
    await expect(list(page).getByRole("combobox", { name: /Owner/ })).toHaveValue(/.+/);
    await list(page).locator("[data-ck]").getByRole("button", { name: "Make managed bundles the default offer", exact: true }).click();
    await expect(page.getByRole("complementary", { name: "Selected item" }).getByRole("heading", { level: 2 })).toHaveText("Make managed bundles the default offer");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("complementary", { name: "Selected item" })).toBeHidden();
    const ctl = page.locator('[data-overview-controls="ck-overview"]');
    await ctl.getByRole("button", { name: /^Double size/ }).click();
    await expect(page.locator('[data-box="ck-overview"]')).toContainText("Confidence this week");
    await ctl.getByRole("button", { name: "Normal size" }).click();
  });

  test("ckOpen: Start check-in opens the form on the first item; an initiative check-in saves with Undo", async ({ page }) => {
    await page.goto("/northwind/strategy/check-ins", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Start check-in" }).click();
    await expect(page.getByTestId("ck-form")).toBeVisible();
    await page.getByRole("button", { name: /^(Check in|Update) Vendor consolidation$/ }).click();
    const form = page.getByTestId("ck-form");
    await form.getByRole("radio", { name: "At risk" }).click();
    await form.getByRole("radio", { name: "Low" }).click();
    await form.getByLabel("Progress").fill("5");
    await form.getByLabel("What changed").fill("Sponsor named");
    await form.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Checked in “Vendor consolidation”");
    await expect(page.locator('[data-ck^="initiative:"]').filter({ has: page.getByRole("button", { name: "Vendor consolidation", exact: true }) })).toContainText("Sponsor named");
    // Every write has Undo: undo this check-in so the plan stays as published for later tests.
    await page.getByText("Checked in “Vendor consolidation”").locator("..").getByRole("button", { name: "Undo" }).click();
    await expect(page.locator('[data-ck^="initiative:"]').filter({ has: page.getByRole("button", { name: "Vendor consolidation", exact: true }) })).not.toContainText("Sponsor named");
  });
});
