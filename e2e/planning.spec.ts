import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { drawerMore } from "./drawer";

async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}
const column = (page: Page, state: string) => page.locator(`[data-box='execution.planning'] [data-card-state='${state}']`);

test("planning: Send to review is blocked without a supports link (AC2), then sent, with Undo", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Paul W\./);
  await page.locator("[data-card='Open our Hamburg office']").click();
  const d = page.getByRole("complementary", { name: "Open our Hamburg office" });
  await expect(d.locator("[data-approval-state='draft']")).toBeVisible();
  await expect(d.getByRole("button", { name: "Send to review" })).toBeDisabled();
  await expect(d.locator("[data-approval-blockers]")).toContainText("link it to the key result it supports");
  await noSeriousA11y(page);
  await drawerMore(d);
  await d.getByRole("button", { name: "Edit", exact: true }).click();
  await page.locator("[data-side-form]:has([data-objective-form])").getByLabel("Supports").selectOption({ index: 1 });
  await page.locator("[data-side-form]:has([data-objective-form])").getByRole("button", { name: "Save" }).click();
  await expect(d.getByRole("button", { name: "Send to review" })).toBeEnabled();
  await d.getByRole("button", { name: "Send to review" }).click();
  await expect(page.getByText("Sent to review: Open our Hamburg office")).toBeVisible();
  await expect(d.locator("[data-approval-state='in_review']")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(d.locator("[data-approval-state='draft']")).toBeVisible();
});

test("planning: the reviewer and due date are shown; approve with comments, then Undo; the approver setting (F9)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Tor L\./);
  await page.locator("[data-card='Make DACH our second home market']").click();
  const d = page.getByRole("complementary", { name: "Make DACH our second home market" });
  await expect(d.locator("[data-reviewers]")).toContainText("Reviewer: Tor L.");
  await expect(d.locator("[data-reviewers]")).toContainText("due 20");
  await d.getByRole("button", { name: "Approve with comments" }).click();
  await page.getByRole("dialog").getByLabel("Comments for the owner").fill("Add a partner milestone in week 4");
  await page.getByRole("dialog").getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved: Make DACH our second home market")).toBeVisible();
  await expect(d.locator("[data-review-note]")).toContainText("Reviewer's comments: Add a partner milestone in week 4");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(d.locator("[data-approval-state='in_review']")).toBeVisible();

  await page.goto("/northwind/settings/okrs");
  const f = page.locator("[data-limits-form]");
  await f.getByLabel("Who approves team OKRs").selectOption("lead");
  await f.getByLabel("With several reviewers").selectOption("all");
  await f.getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.locator("[data-limits-form]").getByLabel("With several reviewers")).toHaveValue("all");
  await page.locator("[data-limits-form]").getByLabel("Who approves team OKRs").selectOption("both");
  await page.locator("[data-limits-form]").getByLabel("With several reviewers").selectOption("any");
  await page.locator("[data-limits-form]").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/saved/i).last()).toBeVisible();
});

test("planning: a reviewer requests changes (Undo), approves, and an admin publishes (Undo)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Tor L\./);
  await page.locator("[data-card='Make DACH our second home market']").click();
  const d = page.getByRole("complementary", { name: "Make DACH our second home market" });
  await d.getByRole("button", { name: "Request changes" }).click();
  await page.getByRole("dialog").getByLabel("What should change?").fill("Add a key result for partner revenue");
  await page.getByRole("dialog").getByRole("button", { name: "Send back" }).click();
  await expect(page.getByText("Sent back for changes: Make DACH our second home market")).toBeVisible();
  await expect(d.locator("[data-review-note]")).toContainText("Add a key result for partner revenue");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(d.locator("[data-approval-state='in_review']")).toBeVisible();
  await d.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("Approved: Make DACH our second home market")).toBeVisible();
  await expect(d.locator("[data-approval-state='approved']")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(column(page, "approved")).toHaveCount(2);

  await page.getByRole("button", { name: "Publish approved (2)" }).click();
  await expect(page.getByText("Published 2 objectives")).toBeVisible();
  await expect(column(page, "published")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(column(page, "approved")).toHaveCount(2);
});

test("planning: the cycle's kickoff thread; a comment, then Undo (F1)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=planning");
  await be(page, /Marta O\./);
  const k = page.locator("[data-box='execution.planning.kickoff']");
  await expect(k).toContainText("Kickoff: Q3 FY27");
  await k.getByLabel("New comment").fill("Can we move the start a week later for the DACH launch?");
  await k.getByRole("button", { name: "Post" }).click();
  await expect(k).toContainText("Can we move the start a week later");
  await page.getByRole("button", { name: "Undo" }).last().click();
  await expect(k).not.toContainText("Can we move the start a week later");
});
