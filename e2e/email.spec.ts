import { test, expect, type Page } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";

type Mail = { to: string; subject: string; text: string; html: string };
const outbox = (): Mail[] => (existsSync("./e2e-outbox.jsonl") ? readFileSync("./e2e-outbox.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
async function lastMailTo(to: string, subject: RegExp): Promise<Mail> {
  await expect.poll(() => outbox().filter((m) => m.to === to && subject.test(m.subject)).length, { timeout: 5000 }).toBeGreaterThan(0);
  return outbox().filter((m) => m.to === to && subject.test(m.subject)).pop()!;
}
const linkPath = (m: Mail) => new URL(m.text.match(/https?:\/\/\S+/)![0]).pathname;
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });

const stamp = Date.now();
const owner = `owner.${stamp}@fjord.example`;
const invitee = `ola.${stamp}@fjord.example`;
let slug = "";

test.describe.serial("email: verify, reset, invite, rate limit", () => {
  test("sign-up sends a verification email; the link confirms the address", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Your name").fill("Ingrid Fjord");
    await page.getByLabel("Work email").fill(owner);
    await page.getByLabel("Password").fill("fjord-pass-1");
    await page.getByLabel("Organisation name").fill("Fjord Logistics");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    slug = new URL(page.url()).pathname.split("/")[1]!;
    const m = await lastMailTo(owner, /Confirm your email/);
    expect(m.html).toContain("Confirm email");
    await page.goto(linkPath(m));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Email confirmed");
    await page.goto(linkPath(m));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("This link no longer works");
  });

  test("an admin invites someone; the invite link creates their login and joins the organisation", async ({ page, browser }) => {
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(owner);
    await page.getByLabel("Password").fill("fjord-pass-1");
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/home`));
    await page.goto(`/${slug}/settings/organization?tab=users`);
    await page.getByRole("button", { name: "+ Invite user" }).first().click();
    const d = page.getByRole("dialog");
    await d.getByLabel("Name", { exact: true }).fill("Ola Nordmann");
    await d.getByLabel("Email").fill(invitee);
    await d.getByRole("button", { name: "Save" }).click();
    await expect(page.locator("tr", { hasText: "Ola Nordmann" })).toContainText("Invited");
    const m = await lastMailTo(invitee, /invited you to Fjord Logistics/);
    expect(m.subject).toBe("Ingrid Fjord invited you to Fjord Logistics on Betelos");

    const other = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p2 = await other.newPage();
    await p2.goto(linkPath(m));
    await expect(p2.getByRole("heading", { level: 1 })).toHaveText("Join Fjord Logistics");
    await shot(p2, "invite");
    await p2.getByLabel("Choose a password").fill("ola-pass-123");
    await p2.getByRole("button", { name: "Join Fjord Logistics" }).click();
    await expect(p2).toHaveURL(new RegExp(`/${slug}/home`));
    await p2.goto(`/${slug}/settings/organization?tab=users`);
    await expect(p2.locator("tr", { hasText: "Ola Nordmann" })).toContainText("Active");
    await other.close();
  });

  test("forgot password: reset link sets a new password and signs you in", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset your password");
    await page.getByLabel("Email").fill(owner);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.locator("p[role=status]")).toContainText("a reset link is on its way");
    await shot(page, "forgot");
    const m = await lastMailTo(owner, /Reset your Betelos password/);
    await page.goto(linkPath(m));
    await page.getByLabel("New password").fill("fjord-pass-2");
    await page.getByRole("button", { name: "Save password" }).click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/home`));
    await page.goto(linkPath(m));
    await expect(page.locator("p[role=alert]")).toContainText("invalid or has expired");
  });

  test("too many wrong passwords are rate limited", async ({ page }) => {
    await page.goto("/sign-in");
    for (let i = 0; i < 10; i++) {
      await page.getByLabel("Email").fill(invitee);
      await page.getByLabel("Password").fill(`wrong-${i}`);
      await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.getByRole("button", { name: "Sign in" }).last().click()]);
      await expect(page.locator("p[role=alert]")).toHaveText("That email and password don't match.");
    }
    await page.getByLabel("Password").fill("ola-pass-123");
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page.locator("p[role=alert]")).toHaveText("Too many attempts. Wait 15 minutes and try again.");
  });
});
