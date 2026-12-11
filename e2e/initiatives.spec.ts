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

test("Strategy › Initiatives lists the work, workload and capacity; an admin adds an initiative, then Undo (F4)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives");
  await expect(page.getByRole("heading", { name: "Initiatives", level: 1 })).toBeVisible();
  await expect(page.getByText("MDR partner offer").first()).toBeVisible();
  await expect(page.locator("[data-hours-left]").first()).toBeVisible();
  await expect(page.locator("[data-capacity]").first()).toBeVisible();
  await noSeriousA11y(page);

  await page.getByRole("button", { name: "New initiative" }).click();
  const f = page.locator("[data-initiative-form]");
  await f.getByLabel("Title").fill("Partner portal in German");
  await f.getByLabel("Tasks done").fill("3");
  await f.getByLabel("Tasks open").fill("9");
  await f.getByRole("button", { name: "Create" }).click();
  await expect(page.getByText('Initiative "Partner portal in German" added')).toBeVisible();
  await expect(page.getByRole("button", { name: /Partner portal in German/ }).or(page.getByText("Partner portal in German")).first()).toBeVisible();
  await undo(page, "Partner portal in German");
  await expect(page.locator("table").getByText("Partner portal in German")).toHaveCount(0);
});

test("the initiative side window shows its key results; a key result shows 'Work done, outcome not moving' (F4)", async ({ page }) => {
  await page.goto("/northwind/strategy?tab=initiatives&open=init:x");
  await page.getByText("German reference programme").first().click();
  const d = page.getByRole("complementary", { name: "German reference programme" });
  await expect(d.locator("[data-serves]")).toContainText("German customer references");
  await d.getByRole("link", { name: "German customer references" }).click();
  const kr = page.getByRole("complementary", { name: "German customer references" });
  await drawerTab(kr, "work");
  await expect(kr.locator("[data-not-moving]")).toContainText("Work done, outcome not moving");
  await expect(kr.locator("[data-work-item]")).toContainText("German reference programme");
});

test("a lead links work to a key result and unlinks it, each with Undo (F4, AC3)", async ({ page }) => {
  await page.goto("/northwind/home?tab=team");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/home?tab=team&team=u3");
  await page.getByRole("button", { name: /Automation playbooks live/ }).first().click();
  const d = page.getByRole("complementary", { name: "Automation playbooks live" });
  await drawerTab(d, "work");
  const w = d.locator("[data-kr-work]");
  await expect(w.locator("[data-work-item]")).toHaveCount(1);
  await expect(w).toContainText("SOAR playbook rollout");
  await expect(w).toContainText("1 blocked");
  await noSeriousA11y(page);

  await w.getByRole("button", { name: "Link work" }).click();
  await w.locator("[data-add-work] select").selectOption({ label: "Night shift triage rota · Security Operations" });
  await w.getByRole("button", { name: "Link", exact: true }).click();
  await expect(page.getByText('"Night shift triage rota" linked')).toBeVisible();
  await expect(w.locator("[data-work-item]")).toHaveCount(2);
  await undo(page, "Night shift triage rota");
  await expect(w.locator("[data-work-item]")).toHaveCount(1);

  await w.locator("[data-work-item]").getByRole("button", { name: "Unlink" }).click();
  await expect(page.getByText("Initiative unlinked")).toBeVisible();
  await expect(w.locator("[data-work-item]")).toHaveCount(0);
  await undo(page, "Initiative unlinked");
  await expect(w.locator("[data-work-item]")).toHaveCount(1);
});
