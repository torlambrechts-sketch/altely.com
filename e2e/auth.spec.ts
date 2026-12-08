import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/screenshots/${name}.png` });
async function noSeriousA11y(page: Page) {
  const r = await new AxeBuilder({ page: page as never }).analyze();
  expect(r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
const email = `kari.${Date.now()}@nordlys.example`;

test.describe.serial("landing, sign up, sign in", () => {
  test("landing page", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("One strategy. Every team pulling the same way.");
    await expect(page.getByRole("link", { name: "Get started free" }).first()).toBeVisible();
    await shot(page, "landing");
    await noSeriousA11y(page);
  });

  test("Try the demo opens the demo organisation without an account", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Try the demo" }).first().click();
    await expect(page).toHaveURL(/\/northwind\/home/);
  });

  test("sign up creates an organisation and signs you in as its admin", async ({ page }) => {
    await page.goto("/sign-up");
    await shot(page, "sign-up");
    await noSeriousA11y(page);
    await page.getByLabel("Your name").fill("Kari Nordmann");
    await page.getByLabel("Work email").fill(email);
    await page.getByLabel("Password").fill("short");
    await page.getByLabel("Organisation name").fill("Nordlys Energi");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("p[role=alert]")).toHaveText("Use at least 8 characters for the password.");
    await page.getByLabel("Password").fill("nordlys-2026");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/nordlys-energi(-\d+)?\/onboarding/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome to Betelos, Nordlys Energi");
    const slug = new URL(page.url()).pathname.split("/")[1];
    await page.goto(`/${slug}/settings/organization?tab=users`);
    await expect(page.locator("tr", { hasText: "Kari Nordmann" })).toContainText("Admin");
    // Every page works for a brand-new, empty organisation.
    for (const p of ["strategy/foundation", "strategy/plan", "strategy/organization", "strategy/my-strategy", "strategy/check-ins", "strategy/health", "inbox", "goals", "my-work", "templates", "work/tasks"]) {
      const r = await page.goto(`/${slug}/${p}`);
      expect(r?.status(), p).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
    // Sign out, then the org needs a sign-in and returns you to where you were going.
    await page.getByRole("button", { name: /Signed in as/ }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/");
    await page.goto(`/${slug}/goals`);
    await expect(page).toHaveURL(/\/sign-in\?next=/);
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page.locator("p[role=alert]")).toHaveText("That email and password don't match.");
    await page.getByLabel("Password").fill("nordlys-2026");
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page).toHaveURL(new RegExp(`/${slug}/home`));
    await shot(page, "new-org-home");
  });

  test("an email can only be used once", async ({ page }) => {
    await page.goto("/sign-up");
    await page.getByLabel("Your name").fill("Someone Else");
    await page.getByLabel("Work email").fill(email);
    await page.getByLabel("Password").fill("another-pass-1");
    await page.getByLabel("Organisation name").fill("Another Org");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("p[role=alert]")).toHaveText("An account with this email already exists. Sign in instead.");
  });
});
