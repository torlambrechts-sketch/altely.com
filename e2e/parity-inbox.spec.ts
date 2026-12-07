import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const unreadCount = async (page: Page) => Number((await page.getByTestId("overview-summary").innerText()).split(" ")[0]);

// docs/parity/inbox.md: ibopen, ibread, ibreadall, cvconv, wkv, ovf/cbx (overview), msel.
test.describe.serial("parity · Inbox", () => {
  test("overview, By day groups, entries with kind and item, unread badge", async ({ page }) => {
    await page.goto("/northwind/inbox", { waitUntil: "networkidle" });
    await expect(page.getByTestId("overview-summary")).toHaveText(/\d+ unread · \d+ items/);
    const box = page.locator('[data-box="ibov"]');
    await expect(box).toContainText("By type");
    await expect(box).toContainText("By area");
    await expect(box).toContainText("Latest unread");
    await expect(page.locator('[data-group="today"]')).toBeVisible();
    const mention = page.locator('[data-entry^="cv:"]', { hasText: "Mention" }).first();
    await expect(mention).toContainText("@Tor L.");
    // The badge counts mentions, replies, assignments and votes (not threads you only follow), as in the prototype.
    const badge = Number((await page.getByRole("tab", { name: /Inbox/ }).innerText()).replace(/\D/g, ""));
    expect(badge).toBeGreaterThan(0);
    expect(badge).toBeLessThanOrEqual(await unreadCount(page));
    await noSeriousA11y(page);
    await page.screenshot({ path: "e2e/screenshots/parity/inbox.png", fullPage: true });
  });

  test("Reply inline, turn a comment into a task, vote, mark read and Mark all read", async ({ page }) => {
    await page.goto("/northwind/inbox", { waitUntil: "networkidle" });
    const before = await unreadCount(page);
    const entry = page.locator('[data-entry^="cv:"]').first();
    await entry.getByRole("button", { name: /^Reply/ }).click();
    await entry.getByLabel("Your reply").fill("On it — will send by Thursday.");
    await entry.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("status")).toContainText("Reply sent");
    await page.locator('[data-entry^="cv:"]').first().getByRole("button", { name: /^Turn into a task/ }).click();
    await expect(page.getByRole("status")).toContainText("Task created");
    await page.locator('[data-entry^="vo:"]').first().getByRole("button", { name: "Vote", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "For", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("Vote recorded");
    await page.locator('[data-entry][data-unread="true"]').first().getByRole("button", { name: "Mark read" }).click();
    await expect.poll(() => unreadCount(page)).toBeLessThan(before);
    await page.getByRole("button", { name: "Mark all read" }).click();
    await expect.poll(() => unreadCount(page)).toBe(0);
    await page.getByRole("status").getByText("All marked as read").locator("..").getByRole("button", { name: "Undo" }).click();
    await expect.poll(() => unreadCount(page)).toBeGreaterThan(0);
  });

  test("opening an entry opens the item in the drawer; By item and By type views", async ({ page }) => {
    await page.goto("/northwind/inbox", { waitUntil: "networkidle" });
    await page.locator('[data-entry^="cv:"]', { hasText: "Key result" }).first().locator("button").first().click();
    await expect(page.getByRole("complementary", { name: "Selected item" }).getByRole("heading", { level: 2 })).toHaveText("German revenue");
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "By item" }).click();
    await expect(page.locator('[data-group^="key_result:"]').first()).toContainText("German revenue");
    await page.getByRole("tab", { name: "By type" }).click();
    await expect(page.locator('[data-column="mention"]')).toContainText("@Tor L.");
  });
});
