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

const CSV = [
  "Goal,Key result,Unit,Responsible,Baseline,Target",
  "Harden the imported SOC,Imported mean time to detect,Security Operations,Samuel O.,40,20",
  "Harden the imported SOC,Imported playbook coverage,Security Operations,Erik S.,50,90",
  ",No objective here,Security Operations,,0,1",
  "Moon base,Craters,Moon Unit,,0,1",
  "Harden the imported SOC,Flat line,Security Operations,,5,5",
].join("\n");

test("import OKRs from a CSV: map columns, preview lists the 3 bad rows, the rest import as drafts; Undo (AC17)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Tor L\./);
  await page.goto("/northwind/settings/okrs?tab=import");
  await page.getByLabel("Or paste the rows").fill(CSV);
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.locator("[data-mapping]").getByLabel("Objective *")).toHaveValue("0");
  await expect(page.locator("[data-mapping]").getByLabel("Owner")).toHaveValue("3");
  const pv = page.locator("[data-box='settings.okrs.preview']");
  await expect(pv.locator("[data-error-line]")).toHaveCount(3);
  await expect(pv.locator("[data-error-line='4']")).toContainText("the objective is empty");
  await expect(pv.locator("[data-error-line='5']")).toContainText('no team called "Moon Unit"');
  await expect(pv.locator("[data-error-line='6']")).toContainText("start and target are both 5");
  await expect(pv).toContainText("Ready: 1 objective with 2 key results. Rows with errors are skipped: 3.");
  await noSeriousA11y(page);
  // Unmapping a required field blocks the import.
  await page.locator("[data-mapping]").getByLabel("Team *").selectOption("-1");
  await expect(pv).toContainText("Map the required fields first: Team.");
  await expect(pv.getByRole("button", { name: /Import \d+ as drafts/ })).toBeDisabled();
  await page.locator("[data-mapping]").getByLabel("Team *").selectOption("2");
  await pv.getByRole("button", { name: "Import 1 as drafts" }).click();
  await expect(page.getByText("Imported 1 objective as drafts with 2 key results into Q3 FY27")).toBeVisible();
  // The drafts are on the planning board (checked in a second tab, so this page keeps its Undo toast).
  const p2 = await page.context().newPage();
  await p2.goto("/northwind/execution?tab=planning");
  const draft = p2.locator("[data-box='execution.planning'] [data-card-state='draft']");
  await expect(draft.getByText("Harden the imported SOC")).toBeVisible();
  await page.locator("[data-toasts] > *", { hasText: "Imported 1 objective" }).getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("[data-toasts] > *", { hasText: "Imported 1 objective" })).toHaveCount(0);
  await p2.reload();
  await expect(p2.getByText("Harden the imported SOC")).toHaveCount(0);
});

test("non-admins cannot import OKRs", async ({ page }) => {
  await page.goto("/northwind/settings/okrs");
  await be(page, /Erik S\./);
  await page.goto("/northwind/settings/okrs?tab=import");
  await expect(page.getByText("Only admins can import OKRs.")).toBeVisible();
});

test("import OKRs from an Excel file (.xlsx, first sheet) (F15)", async ({ page }) => {
  await page.goto("/northwind/settings/okrs?tab=import");
  await page.getByLabel("CSV or Excel file").setInputFiles("e2e/fixtures/okrs.xlsx");
  await expect(page.getByLabel("Or paste the rows")).toHaveValue(/Harden the SOC\tPlaybooks tested quarterly/);
  await expect(page.locator("[data-box='settings.okrs.preview']")).toContainText("Ready: 1 objective with 1 key result");
});
