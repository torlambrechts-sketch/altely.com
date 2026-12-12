import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// F20 Teams, slice 65: All teams and the team page (Overview, OKRs, Work, Help wanted, Members).

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
  await expect(page.getByRole("button", { name: new RegExp(`signed in as ${who.source}`, "i") })).toBeVisible();
}
/** Open a team page from All teams (rows open the team page). */
async function openTeam(page: Page, name: string, tab?: string) {
  await page.goto("/northwind/teams");
  await page.locator(`[data-team-row="${name}"]`).click();
  await expect(page).toHaveURL(/teams\?tab=overview&unit=/);
  if (tab) await page.locator("[data-tab-row]").getByRole("tab", { name: tab }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test("OKR-AC-69: Teams in the rail lists every team with lead, members, health, blocked tasks and help; my teams first; a row opens the team page (AC69)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Emma B\./);
  await page.getByRole("link", { name: "Teams" }).click();
  await expect(page.getByRole("heading", { name: "All teams", level: 1 })).toBeVisible();
  await expect(page.locator("[data-tab-row]")).toHaveCount(0);
  const rows = page.locator("[data-team-row]");
  await expect(rows.first()).toContainText("My team");
  await expect(page.getByRole("row", { name: /^Northwind Germany GmbH/ })).toContainText("Blocked 2");
  await expect(page.getByRole("row", { name: /^Security Operations/ })).toContainText("MDR partner offer");
  await noSeriousA11y(page);
  await page.locator('[data-team-row="Security Operations"]').click();
  await expect(page.getByRole("heading", { name: "Security Operations", level: 1 })).toBeVisible();
  await expect(page.locator("[data-tab-row]").getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
});

test("OKR-AC-70: Home › My team opens my team's page; someone in several teams picks which (AC70)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Emma B\./);
  await page.goto("/northwind/home?tab=team");
  await expect(page).toHaveURL(/\/teams\?tab=overview&unit=/);
  const picker = page.getByLabel("My teams");
  await expect(picker).toBeVisible();
  await picker.selectOption({ label: "Partner channel" });
  await expect(page.getByRole("heading", { name: "Partner channel", level: 1 })).toBeVisible();
  // The picker, Period, Follow and Team check-in sit in the header of every tab.
  for (const tab of ["OKRs", "Work", "Help wanted", "Members"]) {
    await page.locator("[data-tab-row]").getByRole("tab", { name: tab }).click();
    await expect(page.getByLabel("My teams")).toHaveValue(/.+/);
    await expect(page.getByRole("button", { name: /^Follow(ing)?$/ })).toBeVisible();
  }
  await noSeriousA11y(page);
});

test("OKR-AC-70: Follow on a team page follows all the team's objectives, with Undo", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH");
  const follow = page.getByRole("button", { name: /^Follow(ing)?$/ });
  if ((await follow.getAttribute("aria-pressed")) === "true") { await follow.click(); await expect(follow).toHaveAttribute("aria-pressed", "false"); }
  await follow.click();
  await expect(page.locator("[data-toasts]")).toContainText(/Following Northwind Germany GmbH: \d+ objectives/);
  await expect(follow).toHaveAttribute("aria-pressed", "true");
  await page.locator("[data-toasts] > *", { hasText: "Following Northwind Germany GmbH" }).getByRole("button", { name: "Undo" }).click();
  await expect(follow).toHaveAttribute("aria-pressed", "false");
});

test("OKR-AC-71: team Overview answers on track, blocked, help wanted and what moved, with who is on what and help both ways (AC71)", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH");
  for (const id of ["on", "blocked", "help", "moved"]) await expect(page.locator(`[data-tile="${id}"]`)).toBeVisible();
  await expect(page.locator('[data-tile="blocked"]')).toContainText("2 tasks blocked");
  await expect(page.locator('[data-tile="help"]')).toContainText("2 from us · 0 to us");
  await expect(page.getByRole("heading", { name: "Who is on what" })).toBeVisible();
  await expect(page.locator("[data-helper]").first()).toContainText("helping us");
  await expect(page.getByRole("heading", { name: "Asks to us" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Asked by us" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Team check-in" })).toBeVisible();
  await noSeriousA11y(page);
});

test("OKR-AC-71: Team check-in walks the team's key results with an agenda, blocked tasks on each, and a next step that becomes a task with Undo", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH");
  await page.getByRole("link", { name: "Team check-in" }).click();
  await expect(page).toHaveURL(/tab=checkin/);
  await expect(page.getByRole("heading", { name: "Team check-in", level: 1 })).toBeVisible();
  const agenda = page.locator("[data-agenda]");
  await expect(agenda.locator("[data-agenda-item]").first()).toHaveAttribute("aria-current", "step");
  await expect(page.locator("[data-step]")).toContainText(/^1 of \d+$/);
  await noSeriousA11y(page);
  // A key result with blocked tasks shows them (blocked first) in the step.
  const blocked = agenda.locator("li", { has: page.locator("[data-agenda-blocked]") }).first();
  const title = (await blocked.locator("[data-agenda-item]").getAttribute("data-agenda-item"))!;
  await blocked.locator("a").click();
  await expect(page.locator("[data-team-checkin]")).toHaveAttribute("data-team-checkin", title);
  await expect(page.locator("[data-checkin-tasks] h3")).toContainText(/Blocked tasks · [1-9]/);
  // The decision field adds a task on the key result, with Undo.
  const add = page.getByLabel("Add a task");
  if (await add.count()) {
    await add.fill("Agree next step from check-in");
    await add.press("Enter");
    await expect(page.locator("[data-checkin-tasks]")).toContainText("Agree next step from check-in");
    await page.locator("[data-toasts] > *", { hasText: "Agree next step from check-in" }).getByRole("button", { name: "Undo" }).click();
    await expect(page.locator("[data-checkin-tasks]")).not.toContainText("Agree next step from check-in");
  }
  await page.getByRole("link", { name: "End check-in" }).click();
  await expect(page).toHaveURL(/tab=overview/);
});

test("OKR-AC-72: team OKRs is the Execution list scoped to the team, Show defaults to Objectives · Key results, shared key results name the other teams (AC72)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await page.locator("[data-tab-row]").getByRole("tab", { name: "OKRs" }).click();
  await expect(page.getByRole("heading", { name: "Northwind Group", level: 1 })).toBeVisible();
  await expect(page.locator("[data-show-levels]")).toContainText("Objectives · Key results");
  await expect(page.getByText("Grow in DACH").first()).toBeVisible();
  await expect(page.locator("[data-shared]").first()).toContainText(/shared with .*Northwind Germany GmbH/);
  await noSeriousA11y(page);
});

test("OKR-AC-72: a team's OKRs list Shared with us: other teams' key results shared with it, with our share", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH", "OKRs");
  const shared = page.locator("[data-box='teams.shared']");
  await expect(shared.getByRole("heading", { name: "Shared with us" })).toBeVisible();
  await expect(shared.locator("[data-shared]").first()).toContainText(/Our share .+ of .+ · owned by Northwind Group/);
  await noSeriousA11y(page);
});

test("OKR-AC-73: team Work lists our initiatives and those we contribute to, with tasks; Show defaults to Initiatives · Tasks; Ours · Contributing filters (AC73)", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH", "Work");
  await expect(page.locator("[data-show-levels]")).toContainText("Initiatives · Tasks");
  await expect(page.locator('[data-work-init="MDR partner offer"] [data-relation]')).toHaveText("Ours");
  await expect(page.locator('[data-work-init="German reference programme"] [data-relation]')).toHaveText("Contributing");
  await expect(page.locator('[data-work-task="Partner kick-off deck"]')).toBeVisible();
  await noSeriousA11y(page);
  await page.getByRole("button", { name: /Filter/ }).click();
  await page.getByRole("combobox", { name: "Whose" }).selectOption("contributing");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-work-init="MDR partner offer"]')).toHaveCount(0);
  await expect(page.locator('[data-work-init="German reference programme"]')).toBeVisible();
  // Show only tasks: they list flat with their initiative.
  await page.locator("[data-show-levels]").click();
  await page.locator("[data-show-menu]").getByLabel("Initiatives").uncheck();
  await expect(page.locator("[data-work-init]")).toHaveCount(0);
  await expect(page.locator("[data-work-task]").first()).toContainText("German reference programme");
});

test("OKR-AC-76: team Members lists role, key results, open tasks and last check-in; Helping us lists people from other teams (AC76)", async ({ page }) => {
  await openTeam(page, "Northwind Germany GmbH", "Members");
  await expect(page.locator('[data-member="Paul W."]')).toBeVisible();
  await expect(page.getByRole("row", { name: /Paul W\./ })).toContainText("Team lead");
  await expect(page.getByRole("heading", { name: "Helping us" })).toBeVisible();
  await expect(page.getByRole("row", { name: /Security Operations/ })).toContainText("MDR price list from Security Operations");
  await noSeriousA11y(page);
});

test("OKR-AC-79: team Help wanted lists open asks to and from the team; the team that is asked can accept or decline (AC79)", async ({ page }) => {
  await page.goto("/northwind/home");
  await be(page, /Samuel O\./);
  await openTeam(page, "Security Operations", "Help wanted");
  await expect(page.getByRole("heading", { name: "Asked by us" })).toBeVisible();
  await expect(page.getByText("MDR partner offer we can show HanseNet")).toBeVisible();
  // Accept, or Mark delivered once another spec has accepted the shared seeded ask.
  await expect(page.getByRole("button", { name: /^(Accept|Mark delivered)$/ }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: /^Decline/ }).first()).toBeVisible();
  await expect(page.getByText("We have not asked other teams for help.")).toBeVisible();
  await noSeriousA11y(page);
});
