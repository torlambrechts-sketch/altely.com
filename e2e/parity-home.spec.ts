import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

// docs/parity/home.md: view, open, msel, decgo, hdtab, sort, cbx, cbx2, meet, mrunat.
test.describe.serial("parity · Home › My dashboard", () => {
  test("greeting, my overview, Dashboard › This week; tabs and shortcuts", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), Tor$/);
    const tabs = page.getByRole("tablist", { name: "Home" });
    expect((await tabs.getByRole("tab").allInnerTexts()).map((x) => x.replace(/\s*\d+$/, "").trim().toLowerCase())).toEqual(["my dashboard", "inbox", "my goals", "team", "department", "organization"]);
    const side = page.locator("nav").getByRole("link");
    for (const name of ["Strategy foundation", "Strategy map", /Check-ins\s*\d+ due/, /My work\s*\d+/, "Meetings"]) await expect(side.filter({ hasText: name }).first()).toBeVisible();
    await expect(page.getByTestId("overview-summary")).toHaveText(/\d+ key results need attention · \d+ changes suggested/);
    const ov = page.getByTestId("home-overview");
    await expect(ov).toContainText("Work items overdue");
    await expect(ov.locator("[data-answer=atRisk]")).toContainText("German revenue");
    await expect(ov.locator("[data-answer=change]")).toContainText("Decide: Approve 2027 budget frame");
    await expect(page.getByTestId("needs-you")).toContainText("Proposed by Ida L.");
    // The change log is newest first; earlier tests add their own edits, so only check it lists changes with who and when.
    await expect(page.getByTestId("moved").locator("li").first()).toContainText("·");
    await expect(page.getByText("Next ritual")).toBeVisible();
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/home.png", fullPage: true });
    // A shortcut goes to its page in its own module.
    await side.filter({ hasText: "Strategy foundation" }).first().click();
    await expect(page).toHaveURL(/strategy\/foundation/);
  });

  test("open and msel: overview lines and objectives open the drawer, highlighted", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    const drawer = page.getByRole("complementary", { name: "Selected item" });
    await page.getByTestId("home-overview").locator("[data-answer=atRisk]").getByRole("button", { name: /German revenue/ }).click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("German revenue");
    // Another line switches the item; a click outside closes the drawer.
    await page.getByTestId("home-overview").locator("[data-answer=atRisk]").getByRole("button", { name: /Germany 90-day plan/ }).click();
    await expect(drawer.getByRole("heading", { level: 2 })).toHaveText("Germany 90-day plan");
    await page.getByRole("heading", { level: 1 }).click();
    await expect(drawer).toBeHidden();
    const obj = page.locator('[data-item^="objective:"]').first();
    await obj.click();
    await expect(obj).toHaveAttribute("data-selected", "true");
    await expect(drawer).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
  });

  test("hdtab and sort: My key results, My work, Meetings, Company", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    const dash = page.locator('[data-box="dash-home"]');
    await dash.getByRole("tab", { name: "My key results" }).click();
    await expect(page).toHaveURL(/dtab=krs/);
    await expect(dash.locator("tbody tr").first()).toContainText("German revenue");
    await dash.locator("th").getByRole("button", { name: "Progress" }).first().click();
    await expect(dash.locator("tbody tr").first()).toBeVisible();
    await dash.getByRole("tab", { name: "My work" }).click();
    await expect(dash.getByTestId("work-groups")).toContainText("Overdue");
    await dash.getByRole("tab", { name: "Meetings" }).click();
    await expect(dash).toContainText("Decisions waiting");
    await dash.getByRole("tab", { name: "Company" }).click();
    await expect(dash).toContainText("Pillars progress");
    await noSeriousA11y(page);
  });

  test("cbx and cbx2: hide the overview and double its size; remembered", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: /^Double size/ }).click();
    await expect(page.locator('[data-box="ov-home"]')).toHaveAttribute("data-size", "double");
    await expect(page.locator('[data-box="ov-home"]')).toContainText("Decisions waiting");
    await page.getByRole("button", { name: "Normal size" }).click();
    await page.waitForLoadState("networkidle");
    await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.getByRole("button", { name: "Hide overview" }).click()]);
    await expect(page.locator('[data-box="ov-home"]')).toHaveCount(0);
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator('[data-box="ov-home"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Show overview" }).click();
    await expect(page.locator('[data-box="ov-home"]')).toBeVisible();
  });

  test("decgo, meet, mrunat: Decide goes to decisions, Prepare and Start live open the meeting", async ({ page }) => {
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await page.getByTestId("needs-you").getByRole("button", { name: "Decide" }).first().click();
    await expect(page).toHaveURL(/meetings\/actions/);
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Prepare" }).click();
    await expect(page).toHaveURL(/meetings\/[0-9a-f-]{36}$/);
    await page.goto("/northwind/home", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Start live" }).click();
    await expect(page).toHaveURL(/meetings\/[0-9a-f-]{36}\?live=1/);
  });
});
