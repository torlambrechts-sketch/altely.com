import { test, expect, type Page } from "@playwright/test";

async function be(page: Page, who: RegExp) {
  await page.getByRole("button", { name: /signed in as/i }).click();
  await page.getByRole("menuitem", { name: who }).click();
}

test("an admin edits the foundation's purpose and how we work; Readers shows; Undo puts it back", async ({ page }) => {
  await page.goto("/northwind/strategy");
  await be(page, /Tor L\./);
  await expect(page.locator("[data-box='strategy.period']")).toContainText(/Readers\s*Everyone · \d+ people/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const dlg = page.getByRole("dialog", { name: "Edit the foundation" });
  await dlg.getByLabel("Purpose").fill("Keep European companies safe.");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Foundation updated")).toBeVisible();
  await expect(page.getByText("Keep European companies safe.")).toBeVisible();
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST"), page.getByRole("button", { name: "Undo" }).last().click()]);
  await page.reload();
  await expect(page.getByText("Keep European companies safe.")).toHaveCount(0);
});
