import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerTab } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
const undo = (page: Page, text: string) => page.locator("[data-toasts] > *", { hasText: text }).getByRole("button", { name: "Undo" }).click();
const openPlaybooks = async (page: Page) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  await page.getByRole("button", { name: /Automation playbooks live/ }).first().click();
  const d = page.getByRole("complementary", { name: "Automation playbooks live" });
  await drawerTab(d, "work");
  return d;
};

test("a key result synced from Jira records a check-in; another viewer's side window updates live; Undo (F15, AC19)", async ({ page, browser }) => {
  const d = await openPlaybooks(page);
  const src = d.locator("[data-kr-source='jira']");
  await expect(src).toContainText("project = SOC AND labels = playbook");
  await noSeriousA11y(page);
  const other = await (await browser.newContext()).newPage();
  const od = await openPlaybooks(other);
  await drawerTab(od, "checkins");
  await expect(od.locator("[data-history] li").first()).not.toContainText("Synced from Jira");

  await src.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText("Synced: this week's check-in is recorded")).toBeVisible();
  await expect(src.locator("[data-last-sync]")).toContainText("Last sync: 16");
  await drawerTab(d, "checkins");
  await expect(d.locator("[data-history] li").first()).toContainText("Synced from Jira");
  // Live co-editing: the other window shows the new check-in without a reload.
  await expect(od.locator("[data-history] li").first()).toContainText("Synced from Jira", { timeout: 15_000 });
  await undo(page, "Synced");
  await expect(d.locator("[data-history] li").first()).not.toContainText("Synced from Jira");
  await other.context().close();
});

test("a lead sets a key result's source to a URL, then removes it with Undo (F15)", async ({ page }) => {
  const d = await openPlaybooks(page);
  const src = d.locator("[data-kr-source='jira']");
  await src.getByRole("button", { name: "Edit" }).click();
  const f = d.locator("[data-source-form]");
  await f.getByLabel("Value comes from").selectOption("url");
  await f.getByLabel("URL (JSON or CSV)").fill("http://intranet/kpi");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(d.getByRole("alert")).toHaveText("Use an https URL on a public host.");
  await f.getByLabel("URL (JSON or CSV)").fill("https://example.com/soc/kpi.json");
  await f.getByLabel("JSON path or CSV column (empty: last number)").fill("playbooks.live");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Data source saved: URL")).toBeVisible();
  await expect(d.locator("[data-kr-source='url']")).toContainText("https://example.com/soc/kpi.json · playbooks.live");
  await undo(page, "Data source saved");
  await expect(d.locator("[data-kr-source='jira']")).toBeVisible();
});

test("an admin connects Linear with a token, then disconnects with Undo (F15)", async ({ page }) => {
  await page.goto("/northwind/settings/integrations");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/integrations");
  const box = page.locator("[data-box='settings.connections']");
  await box.getByLabel("Tool").selectOption("linear");
  await box.getByLabel("API token").fill("lin_api_e2e_test_token");
  await box.getByRole("button", { name: "Connect" }).click();
  await expect(page.getByText("Linear connected")).toBeVisible();
  await expect(box.locator("[data-connection='linear']")).toContainText("Connected");
  await noSeriousA11y(page);
  await undo(page, "Linear connected");
  await expect(box.locator("[data-connection='linear']")).toContainText("Not connected");
});

test("cycle calendar: Google and Outlook subscribe to a signed feed; a wrong key is refused (F1)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs?tab=cycle");
  const g = await page.locator("[data-subscribe='google']").getAttribute("href");
  expect(g).toMatch(/^https:\/\/calendar\.google\.com\/calendar\/render\?cid=webcal%3A%2F%2F/);
  const o = new URL((await page.locator("[data-subscribe='outlook']").getAttribute("href"))!);
  const feed = new URL(o.searchParams.get("url")!);
  const ok = await page.request.get(feed.pathname + feed.search);
  expect(ok.status()).toBe(200);
  expect(await ok.text()).toContain("BEGIN:VCALENDAR");
  expect((await page.request.get(feed.pathname + "?key=wrong")).status()).toBe(404);
});

test("a key result takes its value from a Google Sheets cell; HubSpot and Salesforce wait for a connection (F15)", async ({ page }) => {
  const d = await openPlaybooks(page);
  await d.locator("[data-kr-source='jira']").getByRole("button", { name: "Edit" }).click();
  const f = d.locator("[data-source-form]");
  const from = f.getByLabel("Value comes from");
  await expect(from.locator("option[value='hubspot']")).toBeDisabled();
  await expect(from.locator("option[value='salesforce']")).toBeDisabled();
  await from.selectOption("sheets");
  await f.getByLabel(/Google Sheets link/).fill("https://docs.google.com/spreadsheets/d/1AbcDEFghijKLMnop/edit#gid=0");
  await f.getByLabel("Cell").fill("b4");
  await f.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Data source saved: Google Sheets")).toBeVisible();
  const src = d.locator("[data-kr-source='sheets']");
  await expect(src).toContainText("B4");
  await src.getByRole("button", { name: "Sync now" }).click();
  await expect(page.getByText("Synced: this week's check-in is recorded")).toBeVisible();
  await drawerTab(d, "checkins");
  await expect(d.locator("[data-history] li").first()).toContainText("Synced from Google Sheets");
  await undo(page, "Synced");
  await undo(page, "Data source saved");
  await drawerTab(d, "work");
  await expect(d.locator("[data-kr-source='jira']")).toBeVisible();
});
