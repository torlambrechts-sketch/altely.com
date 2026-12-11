import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}

test("Reports: overview by week and pillar, teams with the heat map, cycles, and CSV export", async ({ page }) => {
  await page.goto("/northwind/reports");
  await expect(page.getByRole("heading", { name: "Overview", level: 1 })).toBeVisible();
  await expect(page.locator("[data-box='reports.progress'] [data-chart='week-bars']")).toBeVisible();
  const pillars = page.locator("[data-box='reports.pillars']");
  await expect(pillars.getByRole("row")).not.toHaveCount(1);
  await noSeriousA11y(page);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Key results (CSV)" }).click();
  const file = await download;
  const csv = await (await file.createReadStream()).toArray().then((b) => Buffer.concat(b).toString("utf8"));
  expect(csv).toContain("Team,Objective,Key result,Owner");
  expect(csv).toContain("Hamburg partners signed");

  await page.getByRole("tab", { name: "Teams" }).click();
  await expect(page.locator("[data-box='reports.teams']").getByRole("row", { name: /Sales & Marketing/ })).toBeVisible();
  await expect(page.locator("[data-chart='heat-map'] [data-heat]").first()).toBeVisible();
  await noSeriousA11y(page);

  await page.getByRole("tab", { name: "Cycles" }).click();
  const cycles = page.locator("[data-box='reports.cycles']");
  await expect(cycles.getByRole("row", { name: /current/ })).toBeVisible();
  await expect(cycles.getByRole("row", { name: /closed/ }).locator("[data-report-score]")).not.toHaveText("—");
});

test("board pack: company OKRs only, with a print button (F11)", async ({ page }) => {
  await page.goto("/northwind/reports?tab=board");
  await expect(page.getByText(/board pack · Q2 FY27 · as of/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeVisible();
  const objs = page.locator("[data-box='reports.review.objectives']");
  await expect(objs.getByRole("row", { name: /Grow in DACH/ })).toBeVisible();
  await expect(objs.getByRole("row", { name: /A faster, calmer SOC/ })).toHaveCount(0);
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeHidden();
  await expect(objs).toBeVisible();
});

test("every report filters by owner, priority, status and type on the line with search, kept in the link (F11)", async ({ page }) => {
  await page.goto("/northwind/reports");
  const bar = page.locator("[data-report-filters]");
  const all = await bar.getByText(/\d+ key results/).textContent();
  await bar.getByRole("combobox", { name: "Status" }).selectOption("off_track");
  await expect(page).toHaveURL(/f\.status=off_track/);
  await expect(bar.getByText(/\d+ key results/)).not.toHaveText(all!);
  await expect(page.locator("[data-tiles]")).toBeVisible();
  await noSeriousA11y(page);
  await page.getByRole("tab", { name: "Teams" }).click();
  await expect(page).toHaveURL(/tab=teams/);
  await page.goto("/northwind/reports?tab=teams&q=zzzz-nothing");
  await expect(page.locator("[data-box='reports.teams']").getByRole("row", { name: /Sales & Marketing/ })).toHaveCount(0);
  await expect(page.locator("[data-report-filters]").getByRole("combobox", { name: "Priority" })).toBeVisible();
  await expect(page.locator("[data-report-filters]").getByRole("combobox", { name: "Type" })).toBeVisible();
});
