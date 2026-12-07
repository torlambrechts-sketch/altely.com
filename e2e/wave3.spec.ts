import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
let sm = "";
async function switchToSales(page: Page) {
  await page.goto("/northwind/strategy/foundation");
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByRole("button", { name: /Switch to/ }).click();
    await page.getByRole("option", { name: /Sales & Marketing/ }).click({ timeout: 3000 });
    await expect(page).toHaveURL(/unit=/, { timeout: 3000 });
  }).toPass({ timeout: 15000 });
  sm = new URL(page.url()).searchParams.get("unit")!;
}
const strip = (page: Page) => page.getByTestId("approval-strip");

test.describe.serial("wave 3", () => {
  test("department Foundation: title, Draft strip, 1 check to fix, Send disabled", async ({ page }) => {
    await switchToSales(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales & Marketing strategy 2026–2029");
    await expect(strip(page)).toContainText("Draft");
    await expect(strip(page)).toContainText("1 check to fix");
    await expect(page.getByRole("button", { name: "Send for approval" })).toBeDisabled();
    await shot(page, "dept-foundation");
    await noSeriousA11y(page);
  });

  test("linking the unlinked objective passes the check and is in History", async ({ page }) => {
    await page.goto(`/northwind/strategy/foundation?unit=${sm}&tab=our_part`);
    await shot(page, "dept-our-part");
    await page.getByRole("combobox", { name: "Link to… Relaunch the website for mid-market buyers" }).selectOption({ label: "Make managed bundles the default offer" });
    await expect(page.getByRole("status")).toContainText("Relaunch the website for mid-market buyers saved");
    await expect(strip(page)).toContainText("All checks pass");
    await page.getByRole("tab", { name: "History" }).click();
    const ev = page.locator("li[data-event=edited]", { hasText: "Changed Objective · Relaunch the website for mid-market buyers" }).first();
    await expect(ev).toBeVisible();
    await expect(ev).toContainText("Supports:");
    await expect(ev.locator("s")).toHaveText("—");
    await expect(ev).toContainText("Make managed bundles the default offer");
    await shot(page, "dept-history-timeline");
  });

  test("guardrails can only be stricter", async ({ page }) => {
    await page.goto(`/northwind/strategy/foundation?unit=${sm}&tab=guardrails`);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    const margin = page.getByLabel("Ours 1");
    await margin.fill("20 %");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("p[role=alert]")).toHaveText("Minimum gross margin on new deals: a department can only make it stricter");
    await margin.fill("31 %");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("tr", { hasText: "Minimum gross margin on new deals" })).toContainText("31 %");
    await expect(page.locator("tr", { hasText: "Minimum gross margin on new deals" })).toContainText("Stricter");
    await shot(page, "dept-guardrails");
  });

  test("send, then the approver approves; Compare v1 vs v2", async ({ page }) => {
    await page.goto(`/northwind/strategy/foundation?unit=${sm}`);
    await page.getByRole("button", { name: "Send for approval" }).click();
    await expect(strip(page)).toContainText("Sent");
    await page.getByRole("button", { name: "Approve" }).click();
    await expect(strip(page)).toContainText("Approved");
    await expect(strip(page)).toContainText("Version 2");
    await page.getByRole("tab", { name: "History" }).click();
    await page.getByRole("tab", { name: "Compare" }).click();
    await page.getByRole("combobox", { name: "Version A" }).selectOption({ label: "v1 · approved" });
    await page.getByRole("combobox", { name: "Version B" }).selectOption({ label: "v2 · approved" });
    await expect(page.locator("section[data-section=overview]")).toContainText("Charter");
    await expect(page.locator("section[data-section=guardrail]")).toContainText("31 %");
    await expect(page.locator("section[data-section=objectives]")).toContainText("One sales playbook across five countries");
    await shot(page, "dept-history-compare");
  });

  test("propose a change starts draft v3 while v2 stays live", async ({ page }) => {
    await page.goto(`/northwind/strategy/foundation?unit=${sm}`);
    await page.getByRole("button", { name: "Propose a change" }).click();
    await expect(strip(page)).toContainText("Draft");
    await expect(strip(page)).toContainText("Version 3");
    await page.getByRole("tab", { name: "History" }).click();
    await expect(page.locator("li[data-event=started]").first()).toContainText("version 3");
    await page.getByRole("tab", { name: "Compare" }).click();
    await expect(page.getByRole("combobox", { name: "Version A" }).locator("option", { hasText: "v2 · approved" })).toHaveCount(1);
  });

  test("Strategy tree: Matrix shows Finance with no part; branch under Sales & Marketing", async ({ page }) => {
    await page.goto("/northwind/strategy/tree?view=matrix");
    // One cell per pillar (earlier tests may have removed a pillar from the demo plan).
    const pillars = (await page.locator("thead th").count()) - 1;
    const finance = page.locator("tr[data-row=Finance] td");
    await expect(finance).toHaveCount(pillars + 1);
    for (let i = 1; i <= pillars; i++) await expect(finance.nth(i)).toHaveText("No part yet");
    await shot(page, "tree-matrix");
    await noSeriousA11y(page);
    await page.goto(`/northwind/strategy/tree?unit=${sm}`);
    const rows = page.locator("table tbody tr td:first-child");
    await expect(rows).toHaveText([/Sales & Marketing/, /Northwind Germany GmbH/, /Partner channel/, /Growth DACH/]);
    await shot(page, "tree-sales");
  });

  test("Plan under Sales & Marketing: title, context bar, nesting; initiatives count in Health", async ({ page }) => {
    await page.goto(`/northwind/strategy/health?unit=${sm}`);
    const before = Number(await page.getByTestId("overview-stats").getByText("Initiatives", { exact: true }).locator("xpath=preceding-sibling::div[1]").innerText());
    await page.goto(`/northwind/strategy/plan?unit=${sm}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sales & Marketing · Plan 2026–2029");
    await expect(page.getByTestId("context-bar")).toContainText("Sales & Marketing");
    const parent = page.locator("tr", { hasText: "Make MDR the default in every deal" }).first();
    const child = page.locator("tr", { hasText: "Train every seller on MDR" }).first();
    const pad = async (r: typeof parent) => parseInt(await r.locator("td").first().evaluate((e) => getComputedStyle(e).paddingLeft));
    expect(await pad(child)).toBeGreaterThan(await pad(parent));
    const order = await page.locator("tbody tr").evaluateAll((rs) => rs.map((r) => r.textContent ?? ""));
    expect(order.findIndex((x) => x.includes("Train every seller on MDR"))).toBeGreaterThan(order.findIndex((x) => x.includes("Make MDR the default in every deal")));
    await shot(page, "plan-sales");

    await page.getByRole("button", { name: "Add initiative · Train every seller on MDR" }).click();
    await page.getByLabel("Name").fill("MDR sales clinic");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("status")).toContainText("MDR sales clinic added");
    await expect(page.locator("tr", { hasText: "MDR sales clinic" })).toBeVisible();
    await page.goto(`/northwind/strategy/health?unit=${sm}`);
    const after = Number(await page.getByTestId("overview-stats").getByText("Initiatives", { exact: true }).locator("xpath=preceding-sibling::div[1]").innerText());
    expect(after).toBe(before + 1);
    await page.getByRole("tablist", { name: "Health view" }).getByRole("tab", { name: "Initiatives", exact: true }).click();
    await expect(page.locator("tr", { hasText: "MDR sales clinic" })).toBeVisible();
    await shot(page, "health-sales");
  });

  test("check in an objective: its key result value is updated", async ({ page }) => {
    await page.goto("/northwind/strategy/check-ins", { waitUntil: "networkidle" });
    await shot(page, "check-ins");
    await page.getByRole("button", { name: /^(Check in|Update) Grow managed-services revenue in DACH$/ }).click();
    const form = page.getByTestId("ck-form");
    await form.getByLabel("New value for German revenue").fill("3.2");
    await form.getByLabel("What changed").fill("Two new logos in Hamburg");
    await form.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Checked in “Grow managed-services revenue in DACH”");
    await page.goto("/northwind/strategy/plan", { waitUntil: "networkidle" });
    await expect(page.locator("tr", { hasText: "German revenue" }).first()).toContainText("3.2");
  });
});
