import { test, expect, type Page } from "@playwright/test";
import { drawerTab } from "./drawer";
import { readFileSync, existsSync } from "node:fs";

type Mail = { to: string; subject: string; text: string; html: string };
const outbox = (): Mail[] => (existsSync("./e2e-outbox.jsonl") ? readFileSync("./e2e-outbox.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
async function lastMailTo(to: string, subject: RegExp): Promise<Mail> {
  await expect.poll(() => outbox().filter((m) => m.to === to && subject.test(m.subject)).length, { timeout: 5000 }).toBeGreaterThan(0);
  return outbox().filter((m) => m.to === to && subject.test(m.subject)).pop()!;
}
const linkPath = (m: Mail) => new URL(m.text.match(/https?:\/\/\S+/)![0]).pathname;
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/screens/${name}.png` });

const stamp = Date.now();
const owner = `owner.${stamp}@fjord.example`;
const invitee = `ola.${stamp}@fjord.example`;
let slug = "";

test.describe.serial("email: verify, invite, ask notifications, reset, rate limit", () => {
  test("sign-up sends a verification email; the link confirms the address", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Your name").fill("Ingrid Fjord");
    await page.getByLabel("Work email").fill(owner);
    await page.getByLabel("Password").fill("fjord-pass-1");
    await page.getByLabel("Organisation name").fill("Fjord Logistics");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/home/);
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
    expect(m.subject).toBe("Ingrid Fjord invited you to Fjord Logistics on Altely");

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

  test("an ask emails the asked team's lead, and accepting it emails the asker", async ({ page, browser }) => {
    test.slow();
    await page.goto("/sign-in");
    await page.getByLabel("Email").fill(owner);
    await page.getByLabel("Password").fill("fjord-pass-1");
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/home`));

    // A team led by Ola, and a key result Ingrid owns.
    await page.goto(`/${slug}/settings/organization`);
    await page.getByRole("button", { name: "+ Add unit" }).first().click();
    const u = page.getByRole("dialog");
    await u.getByLabel("Name").fill("Fleet Operations");
    await u.getByLabel("Lead").selectOption({ label: "Ola Nordmann" });
    await u.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto(`/${slug}/execution?scope=all`);
    await page.getByRole("button", { name: "New objective" }).click();
    await page.locator("[data-side-form]:has([data-objective-form])").getByLabel("Title").fill("Deliver on time");
    await page.locator("[data-side-form]:has([data-objective-form])").getByRole("button", { name: "Create objective" }).click();
    const od = page.getByRole("complementary", { name: "Deliver on time" });
    await od.getByRole("button", { name: "Add key result" }).click();
    const kf = page.locator("[data-side-form]:has([data-kr-form])");
    await kf.getByLabel("Title").fill("On-time deliveries");
    await kf.getByLabel("Owner").selectOption({ label: "Ingrid Fjord" });
    await kf.getByRole("radio", { name: "%" }).click();
    await kf.getByLabel("Target").fill("95");
    await kf.getByRole("button", { name: "Add key result" }).click();
    await od.getByRole("tab", { name: "Key results" }).click();
    await od.getByRole("button", { name: /On-time deliveries/ }).click();

    const kd = page.getByRole("complementary", { name: "On-time deliveries" });
    await drawerTab(kd, "work");
    await kd.getByRole("button", { name: "Ask for help" }).click();
    const af = page.getByRole("dialog", { name: "Ask for help" });
    await af.getByLabel("What do you need?").fill("Two extra drivers on Fridays");
    await af.getByLabel("Pick a team").selectOption({ label: "Fleet Operations" });
    await af.getByRole("button", { name: "Send request" }).click();
    await expect(page.getByText("Help request sent")).toBeVisible();

    const sent = await lastMailTo(invitee, /asks Fleet Operations for help/);
    expect(sent.subject).toBe("Ingrid Fjord asks Fleet Operations for help");
    expect(sent.text).toContain("Two extra drivers on Fridays");
    expect(sent.text).toContain("On-time deliveries");

    const other = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const p2 = await other.newPage();
    await p2.goto("/sign-in");
    await p2.getByLabel("Email").fill(invitee);
    await p2.getByLabel("Password").fill("ola-pass-123");
    await p2.getByRole("button", { name: "Sign in" }).last().click();
    await expect(p2).toHaveURL(new RegExp(`/${slug}/home`));
    await p2.goto(new URL(sent.text.match(/https?:\/\/\S+/)![0]).pathname + new URL(sent.text.match(/https?:\/\/\S+/)![0]).search);
    await drawerTab(p2.getByRole("complementary", { name: "On-time deliveries" }), "work");
    const ask = p2.getByRole("complementary", { name: "On-time deliveries" }).locator("[data-follow='Two extra drivers on Fridays']");
    await ask.getByRole("button", { name: "Accept" }).click();
    await expect(p2.getByText("Accepted: Two extra drivers on Fridays")).toBeVisible();
    await shot(p2, "ask-accepted");
    await other.close();

    const back = await lastMailTo(owner, /accepted your ask/);
    expect(back.subject).toBe("Fleet Operations accepted your ask");
    expect(back.text).toContain("Ola Nordmann in Fleet Operations accepted");
  });

  test("forgot password: reset link sets a new password and signs you in", async ({ page }) => {
    await page.goto("/sign-in");
    await page.getByRole("link", { name: "Forgot password?" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Reset your password");
    await page.getByLabel("Email").fill(owner);
    await page.getByRole("button", { name: "Send reset link" }).click();
    await expect(page.locator("p[role=status]")).toContainText("a reset link is on its way");
    await shot(page, "forgot");
    const m = await lastMailTo(owner, /Reset your Altely password/);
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
