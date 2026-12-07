import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const undo = (page: Page, msg: string | RegExp) => page.getByRole("status").filter({ hasText: msg }).last().getByRole("button", { name: "Undo" }).click();

// docs/parity/meetings-*.md: All meetings (rhythm, list, calendar, board), Templates, Issues, Notes, Actions & decisions.
test.describe.serial("parity · Meetings", () => {
  test("All meetings: overview, rhythm with the selected ritual, sidebar counts and Coming up", async ({ page }) => {
    await page.goto("/northwind/meetings", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Operating rhythm");
    const ov = page.locator('[data-box="meetings-overview"]');
    for (const p of ["Next 30 days by type", "Recent meeting ratings", "Open from meetings"]) await expect(ov).toContainText(p);
    await expect(page.getByTestId("ritual-detail")).toContainText("Management review");
    await expect(page.getByTestId("rhythm-stats")).toContainText("Rhythm health");
    await page.locator('[data-row="Board review"] button').first().click();
    await expect(page.getByTestId("ritual-detail")).toContainText("Board review");
    await expect(page.locator('[data-widget="coming-up"]')).toContainText("Board review — 2027 budget approval");
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/meetings-rhythm.png", fullPage: true });
    for (const v of ["List", "Calendar", "Board"]) { await page.getByRole("tab", { name: v }).click(); await expect(page).toHaveURL(new RegExp(`view=${v.toLowerCase()}`)); }
    await expect(page.locator("[data-meeting]").first()).toBeVisible();
  });

  test("Templates: cards, create a meeting from a template (Undo)", async ({ page }) => {
    await page.goto("/northwind/meetings/templates", { waitUntil: "networkidle" });
    await expect(page.locator("[data-template]")).toHaveCount(8);
    await noSeriousA11y(page);
    await page.getByRole("button", { name: "Create meeting: Board review" }).first().click();
    await page.getByRole("dialog").getByLabel("Name").fill("Extra board session");
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await undo(page, /added/);
    await page.getByRole("tab", { name: "By cadence" }).click();
    await expect(page.getByRole("heading", { name: /Quarterly/ })).toBeVisible();
  });

  test("Issues: overview, priority, vote, drawer", async ({ page }) => {
    await page.goto("/northwind/meetings/issues", { waitUntil: "networkidle" });
    await expect(page.locator('[data-box="issues-overview"]')).toContainText("Most votes");
    const row = page.locator('[data-issue="Night-shift handovers in the SOC lose context"]');
    await row.getByRole("button", { name: /Vote .* up/ }).click();
    await expect(row.getByRole("button", { name: /Remove your vote/ })).toContainText("1");
    await undo(page, /Vote saved/);
    await row.getByRole("button", { name: "Discuss" }).click();
    await expect(page).toHaveURL(/open=issue/);
    await noSeriousA11y(page);
    await page.keyboard.press("Escape");
    await expect(page).not.toHaveURL(/open=issue/);
    await page.getByRole("tab", { name: "Board" }).click();
    await expect(page.getByText("Top 3 this week")).toBeVisible();
  });

  test("Actions & decisions: work item, vote, decide", async ({ page }) => {
    await page.goto("/northwind/meetings/actions", { waitUntil: "networkidle" });
    const a = page.locator('[data-action="Decide on partner margin guardrails for DACH"]');
    await a.getByRole("button", { name: /work item/ }).click();
    await expect(a).toContainText("Work item ›");
    await undo(page, /work item/);
    await expect(a.getByRole("button", { name: /work item/ })).toBeVisible();
    const dcard = page.locator('[data-decision="Offer a relocation package (up to € 10 k) for the Hamburg sales lead"]');
    await dcard.getByRole("button", { name: "👍 For" }).click();
    await expect(dcard.getByRole("button", { name: "👍 For" })).toHaveAttribute("aria-pressed", "true");
    await undo(page, /./);
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/meetings-actions.png", fullPage: true });
  });

  test("Notes: reader with marks; a task mark creates a task (Undo); list and timeline", async ({ page }) => {
    await page.goto("/northwind/meetings/notes", { waitUntil: "networkidle" });
    await page.locator('[data-note="Management review — November"]').click();
    const r = page.getByTestId("note-reader");
    await expect(r).toContainText("Fund two German-speaking analysts from Q1");
    await expect(r.locator('[data-mark^="Sales-lead hiring"]')).toContainText("→");
    const mark = r.locator('[data-mark="Paul to bring the Germany 90-day plan"]');
    await mark.getByRole("button", { name: "Create task" }).click();
    await expect(mark).toContainText("✓ Task created");
    await undo(page, /Task created/);
    await expect(mark.getByRole("button", { name: "Create task" })).toBeVisible();
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/meetings-notes.png", fullPage: true });
    await page.getByRole("tab", { name: "List" }).click();
    await expect(page.getByRole("table")).toContainText("Management review — November");
    await page.getByRole("tab", { name: "Timeline" }).click();
    await expect(page.getByRole("heading", { name: /November 2026/ })).toBeVisible();
  });
});
