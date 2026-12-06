import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
}

test.describe.serial("wave 4", () => {
  test("Home dashboards show Five answers for the selected unit", async ({ page }) => {
    await page.goto("/northwind/home");
    await expect(page.getByTestId("five-answers")).toContainText("What is at risk");
    await expect(page.locator("[data-answer=atRisk]")).toContainText("German revenue");
    await shot(page, "home-five-answers");
    await noSeriousA11y(page);
    await page.getByRole("button", { name: /Switch to/ }).click();
    await page.getByRole("option", { name: /Sales & Marketing/ }).click();
    await expect(page.getByText("Sales & Marketing · Five answers")).toBeVisible();
  });

  test("creating a goal: the key result picker lists department KRs labelled with the unit", async ({ page }) => {
    await page.goto("/northwind/goals");
    await shot(page, "goals");
    await noSeriousA11y(page);
    await page.getByRole("button", { name: "+ Goal" }).click();
    const picker = page.getByRole("dialog").getByLabel("Key result");
    const labels = await picker.locator("option").allTextContents();
    const dept = labels.filter((l) => l.endsWith("· Sales & Marketing"));
    expect(dept.length).toBeGreaterThan(0);
    await page.getByRole("dialog").getByLabel("Name").fill("Coach sellers on MDR");
    await picker.selectOption({ label: dept[0]! });
    await page.getByRole("dialog").getByLabel("Target").fill("10");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("Coach sellers on MDR added");
    await expect(page.locator('[data-box="goals-mine"] tr', { hasText: "Coach sellers on MDR" })).toContainText(dept[0]!.replace(" · Sales & Marketing", ""));
    await expect(page.locator('[data-box="goals-team"]')).toContainText("Team goals");
  });

  test("replying on a mention in My work opens the thread with the reply box focused", async ({ page }) => {
    await page.goto("/northwind/my-work");
    await expect(page.getByTestId("context-ribbon")).toBeVisible();
    await shot(page, "my-work");
    await noSeriousA11y(page);
    await page.locator("li[data-mention]").first().getByRole("button", { name: /Reply/ }).click();
    const dialog = page.getByRole("dialog", { name: "Thread" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Your reply")).toBeFocused();
    await page.keyboard.type("Approved — go ahead. @Ida L. please book it.");
    await dialog.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("status")).toContainText("Reply sent");
    await expect(dialog).toContainText("Approved — go ahead.");
    await shot(page, "my-work-thread");
  });

  test("Inbox lists mentions and tasks, with List and Board", async ({ page }) => {
    await page.goto("/northwind/inbox");
    await expect(page.locator("tr", { hasText: "@Tor L." }).first()).toBeVisible();
    await shot(page, "inbox");
    await noSeriousA11y(page);
    await page.getByRole("tab", { name: "Board", exact: true }).click();
    await expect(page.locator('[data-column="mention"]')).toContainText("@Tor L.");
  });

  test("Templates: anyone drafts a company template, admins publish", async ({ page }) => {
    await page.goto("/northwind/templates");
    await shot(page, "templates");
    await noSeriousA11y(page);
    await page.getByRole("button", { name: "+ New template" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill("Quarterly partner review");
    await page.getByRole("button", { name: "Save" }).click();
    const card = page.locator("[data-template='Quarterly partner review']");
    await expect(card).toContainText("Draft");
    await card.getByRole("button", { name: "Publish" }).click();
    await expect(card).toContainText("Published");
  });

  test("Work: add a task and move it", async ({ page }) => {
    await page.goto("/northwind/work/tasks");
    await shot(page, "work-tasks");
    await noSeriousA11y(page);
    await page.getByRole("button", { name: "+ Task" }).click();
    await page.getByRole("dialog").getByLabel("Name").fill("Book the Hamburg partner summit");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator('[data-column="to_do"]')).toContainText("Book the Hamburg partner summit");
    await page.getByRole("tab", { name: "List", exact: true }).click();
    await page.getByRole("combobox", { name: "Status: Book the Hamburg partner summit" }).selectOption({ label: "In progress" });
    await expect(page.getByRole("status").last()).toContainText("Book the Hamburg partner summit saved");
    await page.goto("/northwind/work/workspaces");
    await expect(page.locator("tr", { hasText: "Germany market entry" })).toBeVisible();
    await page.goto("/northwind/work/sprints");
    await expect(page.locator("tr", { hasText: "Growth DACH · Sprint 23" })).toContainText("Active");
  });

  test("Values: give a shout-out", async ({ page }) => {
    await page.goto("/northwind/strategy/foundation?tab=values");
    await expect(page.locator("[data-value='Customer first']")).toContainText("Recognised 1 times");
    await page.getByRole("button", { name: "Give a shout-out" }).click();
    const d = page.getByRole("dialog");
    await d.getByLabel("To", { exact: true }).selectOption({ label: "Hanna S." });
    await d.getByLabel("Value", { exact: true }).selectOption({ label: "Own it" });
    await d.getByLabel("What they did").fill("Closed November in four days.");
    await d.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("status")).toContainText("Shout-out sent to Hanna S.");
    await expect(page.locator("[data-value='Own it']")).toContainText("Recognised 1 times");
    await shot(page, "values");
  });

  test("Integrations shows the Microsoft 365 calendar status", async ({ page }) => {
    await page.goto("/northwind/settings/integrations");
    await expect(page.locator("[data-integration=microsoft365]")).toContainText("Not connected");
  });
});
