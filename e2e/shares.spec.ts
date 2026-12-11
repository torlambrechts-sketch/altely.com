import { test, expect, type Page } from "@playwright/test";
import { drawerTab } from "./drawer";
import AxeBuilder from "@axe-core/playwright";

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

test("a shared key result shows each team's share and the confidence spread; a team checks in its share and the key result rolls up, then Undo (AC22)", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  await be(page, /Emma B\./);
  await page.getByRole("row", { name: /Partner-sourced pipeline/ }).first().click();
  const d = page.getByRole("complementary", { name: "Partner-sourced pipeline" });
  await drawerTab(d, "checkins");
  const s = d.locator("[data-kr-shares]");
  await expect(s.locator("[data-share]")).toHaveCount(2);
  await expect(s.locator("[data-share-spread]")).toHaveText("Confidence 5–6");
  // The spread is also drawn week by week (AC22).
  await expect(s.locator("[data-share-history] [data-chart='spread-band']")).toBeVisible();
  await noSeriousA11y(page);

  const pc = s.locator("[data-share='Partner channel']");
  await pc.getByRole("button", { name: "Check in share" }).click();
  await pc.getByLabel("Value for Partner channel").fill("1500000");
  await pc.getByLabel("Confidence for Partner channel").selectOption("8");
  await pc.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Checked in your share of “Partner-sourced pipeline”")).toBeVisible();
  await expect(s.locator("[data-share-spread]")).toHaveText("Confidence 5–8");
  await expect(s.locator("[data-share-total]")).toContainText("2");
  await undo(page, "Checked in your share");
  await expect(s.locator("[data-share-spread]")).toHaveText("Confidence 5–6");
});

test("an editor splits a key result between teams; someone outside the teams cannot check in a share (AC22)", async ({ page }) => {
  await page.goto("/northwind/home?tab=company");
  await be(page, /Erik S\./);
  await page.getByRole("row", { name: /Partner-sourced pipeline/ }).first().click();
  const d = page.getByRole("complementary", { name: "Partner-sourced pipeline" });
  await drawerTab(d, "checkins");
  await expect(d.locator("[data-share]")).toHaveCount(2);
  await expect(d.getByRole("button", { name: "Check in share" })).toHaveCount(0);
});

test("a draft is shared with peer teams for feedback; peers comment, the card shows Peer feedback, then Stop and Undo (AC23)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Paul W\./);
  const card = page.locator("[data-card='Open our Hamburg office']");
  await expect(card.locator("[data-peer-feedback]")).toBeVisible();
  await card.click();
  const d = page.getByRole("complementary", { name: "Open our Hamburg office" });
  await expect(d.locator("[data-peer-feedback]")).toBeVisible();
  await d.getByRole("tab", { name: "Discussion" }).click();
  await expect(d.getByText(/Peer feedback: can the Hamburg team/)).toBeVisible();
  await d.getByRole("button", { name: "Stop peer feedback" }).click();
  await expect(page.getByText("Stopped peer feedback on “Open our Hamburg office”")).toBeVisible();
  await expect(card.locator("[data-peer-feedback]")).toHaveCount(0);
  await undo(page, "Stopped peer feedback");
  await expect(card.locator("[data-peer-feedback]")).toBeVisible();
  await noSeriousA11y(page);
});
