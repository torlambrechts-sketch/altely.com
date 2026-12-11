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
const ISO = "Certify against ISO 27001";

test("start an objective from an OKR library template, with its key results; Undo (F17)", async ({ page }) => {
  await page.goto("/northwind/execution?tab=library");
  await be(page, /Samuel O\./);
  await page.goto("/northwind/execution?tab=library");
  const box = page.locator("[data-box='execution.library']");
  await expect(box.locator("[data-template]")).toHaveCount(10);
  await page.getByPlaceholder("Search templates").fill("ISO");
  await expect(box.locator("[data-template]")).toHaveCount(1);
  await noSeriousA11y(page);
  await box.getByRole("button", { name: `Use template: ${ISO}` }).click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await expect(f.getByLabel("Title")).toHaveValue(ISO);
  await expect(f.locator("[data-template-krs]")).toContainText("Open major findings");
  await f.getByRole("button", { name: "Create objective" }).click();
  await expect(page.getByText(`Objective added from the library: ${ISO}, with 3 key results`)).toBeVisible();
  const d = page.getByRole("complementary", { name: ISO });
  await d.getByRole("tab", { name: "Key results" }).click();
  await expect(d.locator("[data-objective-krs] li")).toHaveCount(3);
  await Promise.all([page.waitForResponse((r) => r.request().method() === "POST" && (r.request().postData() ?? "").includes("eyJ")), page.locator("[data-toasts] > *", { hasText: "added from the library" }).getByRole("button", { name: "Undo" }).click()]);
  await page.goto("/northwind/execution?scope=all");
  await expect(page.getByRole("row", { name: new RegExp(ISO) })).toHaveCount(0);
  await expect(page.getByRole("row", { name: /Open major findings/ })).toHaveCount(0);
});

test("New objective offers Start from template, which fills the title", async ({ page }) => {
  await page.goto("/northwind/execution");
  await be(page, /Tor L\./);
  await page.getByRole("button", { name: "New objective" }).click();
  const f = page.locator("[data-side-form]:has([data-objective-form])");
  await f.getByLabel("Start from template").selectOption({ label: "Keep and grow our customers · Customer success" });
  await expect(f.getByLabel("Title")).toHaveValue("Keep and grow our customers");
  await expect(f.locator("[data-template-krs]")).toContainText("Net revenue retention");
});
