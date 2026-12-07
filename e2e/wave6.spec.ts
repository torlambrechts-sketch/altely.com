import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test.describe.serial("wave 6", () => {
  test("open a weekly meeting from the rhythm grid and run it; an action appears in Actions and decisions", async ({ page }) => {
    await page.goto("/northwind/meetings/rhythm");
    await shot(page, "meetings-rhythm");
    await noSeriousA11y(page);
    await page.locator('[data-row="Weekly team check-in"] a').last().click();
    await expect(page).toHaveURL(/\/meetings\/[0-9a-f-]{36}/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Weekly check-in");
    await expect(page.getByTestId("agenda")).toContainText("Key results without a check-in");
    await expect(page.locator('[data-box="scorecard"]')).toContainText("Monthly recurring revenue");
    await expect(page.locator('[data-box="run-kpis"]')).toContainText("DACH pipeline value");
    await page.getByRole("button", { name: "+ Action" }).click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Action").fill("Send the Hamburg partner shortlist");
    await d.getByLabel("Owner").selectOption({ label: "Paul W." });
    await d.getByRole("button", { name: "Save" }).click();
    await expect(page.locator('[data-box="run-actions"]')).toContainText("Send the Hamburg partner shortlist");
    await page.getByRole("button", { name: "Mark as held" }).click();
    await expect(page.getByTestId("meeting-strip")).toContainText("Held");
    await shot(page, "meeting-run");
    await page.goto("/northwind/meetings/actions");
    const row = page.locator('[data-box="mtg-actions"] tr', { hasText: "Send the Hamburg partner shortlist" });
    await expect(row).toContainText("Weekly check-in");
    await expect(row).toContainText("Paul W.");
  });

  test("raise an issue, rank it, mark it solved", async ({ page }) => {
    await page.goto("/northwind/meetings/issues");
    await page.getByRole("button", { name: "+ Raise issue" }).click();
    await page.getByRole("dialog").getByLabel("Issue").fill("Partner contracts take three legal rounds");
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    const title = "Partner contracts take three legal rounds";
    await expect(page.locator(`[data-rank="${title}"]`)).toHaveText("0");
    await page.getByRole("button", { name: `Rank up ${title}` }).click();
    await expect(page.locator(`[data-rank="${title}"]`)).toHaveText("1");
    await page.getByRole("button", { name: `Rank up ${title}` }).click();
    await expect(page.locator(`[data-rank="${title}"]`)).toHaveText("2");
    await page.getByRole("button", { name: `Solve ${title}` }).click();
    await page.getByRole("dialog").getByLabel("How it was solved").fill("Standard partner contract agreed with legal");
    await page.getByRole("dialog").getByRole("button", { name: "Mark solved" }).click();
    await expect(page.locator("tr", { hasText: title })).toHaveCount(0);
    await page.getByRole("tab", { name: /Solved/ }).click();
    const solved = page.locator(`[data-solved="${title}"]`);
    await expect(solved).toContainText("Tor L.");
    await expect(solved).toContainText(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" }));
    await shot(page, "issues-solved");
  });

  test("planning two tasks in My week over capacity shows the load in red", async ({ page }) => {
    await page.goto("/northwind/my-week");
    await shot(page, "my-week");
    const days = await page.locator("[data-load]").evaluateAll((els) => els.map((e) => e.getAttribute("data-load")!));
    const monday = days[0]!;
    const label = new Date(monday).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
    await page.getByRole("combobox", { name: "Plan for Board pack: Q4 strategy status" }).selectOption({ label });
    await expect(page.locator(`[data-load="${monday}"]`)).toContainText("3 / 4 h");
    await page.getByRole("combobox", { name: "Plan for 2027 budget frame sign-off with CFO" }).selectOption({ label });
    const load = page.locator(`[data-load="${monday}"]`);
    await expect(load).toContainText("5 / 4 h");
    await expect(load).toHaveAttribute("data-over", "true");
    await expect(load).toHaveCSS("color", "rgb(159, 29, 51)");
    await shot(page, "my-week-over");
  });

  test("meetings list, calendar, scorecard, notes, templates and this week open", async ({ page }) => {
    await page.goto("/northwind/meetings");
    await page.getByRole("tab", { name: "Calendar" }).click();
    await expect(page.locator("[data-day]").first()).toBeVisible();
    for (const [path, text] of [["meetings/scorecard", "Monthly recurring revenue"], ["meetings/templates", "Weekly team check-in"], ["meetings/this-week", "Top issues"]] as const) {
      await page.goto(`/northwind/${path}`);
      await expect(page.locator("main")).toContainText(text);
    }
    await page.goto("/northwind/meetings/templates");
    await page.getByRole("button", { name: "Edit Weekly team check-in" }).click();
    await page.getByRole("dialog").getByLabel("Agenda item 4").fill("Commitments and owners for next week");
    await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Weekly team check-in saved");
  });
});
