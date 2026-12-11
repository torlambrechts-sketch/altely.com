import { test, expect, type Page } from "@playwright/test";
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

test("planning session: add an idea, dot-vote (3 each), make a top idea a draft objective, its owner is told (AC25); Undo (P14)", async ({ page, browser }) => {
  await page.goto("/northwind/execution?tab=session");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/execution?tab=session");
  await expect(page.locator("[data-look-back]")).toContainText("Stand up a 24/7 SOC");
  await expect(page.locator("[data-look-back]")).toContainText("Agree MFA dates");
  const box = page.locator("[data-box='execution.session.ideas']");
  await expect(box).toContainText("You have 1 of 3 votes left");
  await noSeriousA11y(page);

  await box.getByLabel("New idea for an objective").fill("Phishing drills every month");
  await box.getByRole("button", { name: "Add idea" }).click();
  await expect(page.getByText("Idea added: Phishing drills every month")).toBeVisible();
  const idea = box.locator("[data-idea='Phishing drills every month']");
  await idea.getByRole("button", { name: "Vote: Phishing drills every month" }).click();
  await expect(idea.locator("[data-votes]")).toHaveText("1 vote");
  await expect(box).toContainText("You have 0 of 3 votes left");
  await expect(box.getByRole("button", { name: "Vote: 24/7 coverage without overtime" })).toBeDisabled();
  await undo(page, "Voted for Phishing drills");
  await expect(idea.locator("[data-votes]")).toHaveText("0 votes");
  // A duplicate is merged into another idea: its votes move over; Undo brings it back.
  await idea.getByRole("button", { name: "Vote: Phishing drills every month" }).click();
  await expect(idea.locator("[data-votes]")).toHaveText("1 vote");
  const keep = box.locator("[data-idea='24/7 coverage without overtime'] [data-votes]");
  const before = parseInt((await keep.textContent()) ?? "0", 10);
  await idea.getByLabel("Merge into: Phishing drills every month").selectOption({ label: "24/7 coverage without overtime" });
  await expect(page.getByText("Merged “Phishing drills every month” into “24/7 coverage without overtime”")).toBeVisible();
  await expect(idea).toHaveCount(0);
  const votes = (n: number) => (n === 1 ? "1 vote" : `${n} votes`);
  await expect(keep).toHaveText(votes(before + 1));
  await undo(page, "Merged “Phishing drills");
  await expect(idea.locator("[data-votes]")).toHaveText("1 vote");
  await expect(keep).toHaveText(votes(before));
  await idea.getByRole("button", { name: "Remove vote: Phishing drills every month" }).click();
  await expect(idea.locator("[data-votes]")).toHaveText("0 votes");
  await idea.getByLabel("Merge into: Phishing drills every month").selectOption({ label: "24/7 coverage without overtime" });
  await expect(idea).toHaveCount(0);

  const top = box.locator("[data-idea='Cut false positives in half']");
  await top.getByLabel("Owner").selectOption({ label: "Rui A." });
  await top.getByRole("button", { name: "Make draft objective: Cut false positives in half" }).click();
  await expect(page.getByText("Draft objective created: Cut false positives in half")).toBeVisible();
  await expect(top).toContainText("Draft objective");
  const p2 = await page.context().newPage();
  await p2.goto("/northwind/execution?tab=planning");
  await expect(p2.locator("[data-box='execution.planning'] [data-card-state='draft']").getByText("Cut false positives in half")).toBeVisible();
  const rui = await (await browser.newContext()).newPage();
  await rui.goto("/northwind/inbox");
  await be(rui, /Rui A\./);
  await rui.goto("/northwind/inbox");
  await expect(rui.getByText("You own a new draft objective from the planning session: Cut false positives in half")).toBeVisible();
  // Step 5: submit the session (AC25): it is stored with its votes, the board marks the team, Undo takes it back.
  await page.locator("[data-box='execution.session.submit']").getByRole("button", { name: "Submit the session" }).click();
  await expect(page.getByText(/Session of .+ submitted/)).toBeVisible();
  await expect(page.locator("[data-session-submitted]")).toBeVisible();
  await p2.reload();
  await expect(p2.locator("[data-card='Cut false positives in half'] [data-session-done]")).toBeVisible();
  await undo(page, "submitted");
  await expect(page.locator("[data-session-submitted]")).toHaveCount(0);
  await undo(page, "Draft objective created");
  await expect(top.getByRole("button", { name: "Make draft objective: Cut false positives in half" })).toBeVisible();
  await p2.reload();
  await expect(p2.getByText("Cut false positives in half")).toHaveCount(0);
});

test("confidence poll: a vote changes the average; a spread over 4 asks for a discussion; Undo", async ({ page }) => {
  await page.goto("/northwind/execution?tab=session");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/execution?tab=session");
  const poll = page.locator("[data-poll='Alerts closed without a person']");
  await expect(poll.locator("[data-poll-summary]")).toHaveText("3 votes · average 5.7 · 3–8");
  await expect(poll).toContainText("Wide spread: discuss");
  await poll.getByLabel("Your vote: Alerts closed without a person").selectOption("5");
  await expect(page.getByText("Your confidence in Alerts closed without a person: 5")).toBeVisible();
  await expect(poll.locator("[data-poll-summary]")).toHaveText("3 votes · average 4.7 · 3–6");
  await expect(poll).not.toContainText("Wide spread");
  await undo(page, "Your confidence in");
  await expect(poll.locator("[data-poll-summary]")).toHaveText("3 votes · average 5.7 · 3–8");
});
