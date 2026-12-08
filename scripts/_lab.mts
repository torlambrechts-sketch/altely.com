import { chromium, type Page } from "playwright";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message));
const B = "http://localhost:3199/northwind";
const toast = async (pg: Page) => { const s = pg.getByRole("status").last(); await s.waitFor({ timeout: 4000 }).catch(() => {}); const txt = await s.textContent().catch(() => null); const undo = await s.getByRole("button", { name: "Undo" }).count().catch(() => 0); return `${txt} undo=${undo}`; };
await p.goto(`${B}/home`, { waitUntil: "networkidle" });
console.log("menu Lab:", await p.getByRole("link", { name: /Lab/ }).count());
for (const s of ["pillar", "unit", "objective", "initiative"]) {
  await p.goto(`${B}/lab/planner?start=${s}`, { waitUntil: "networkidle" });
  console.log(s, "cols", await p.locator("[data-testid=lab-columns] section").count(), "hz", await p.locator("[data-horizon]").count(), "scrollW", await p.evaluate(() => document.documentElement.scrollWidth));
}
await p.goto(`${B}/lab/planner`, { waitUntil: "networkidle" });
let navs = 0; p.on("framenavigated", () => navs++);
for (const v of ["Outline", "List", "Kanban", "Timeline", "Map", "Columns"]) {
  await p.getByRole("tab", { name: v }).click(); await p.waitForTimeout(300);
  const bar = p.locator('[data-filterset="lab"]');
  console.log(v, "search", await bar.locator("input").count(), "unit", await bar.getByRole("combobox", { name: /Unit/ }).count(), "krs", await bar.getByText("Key results").count(), "tasks", await bar.getByText("Tasks").count(), "scrollW", await p.evaluate(() => document.documentElement.scrollWidth));
  await p.screenshot({ path: `parity-out/lab-${v.toLowerCase()}.png`, fullPage: true });
}
console.log("navigations", navs);
// rename in columns
const nm = p.getByTestId("lab-columns").getByRole("textbox").nth(1);
const old = await nm.inputValue(); await nm.fill(old + " X"); await nm.press("Enter"); console.log("rename:", await toast(p)); await p.waitForTimeout(500);
// add at each level in columns
for (const k of ["Pillar", "Objective", "Key result", "Initiative", "Task"]) { const btn = p.getByTestId("lab-columns").getByRole("button", { name: `+ ${k}` }).first(); if (await btn.count()) { await btn.click(); console.log("add", k, await toast(p)); await p.waitForTimeout(600); } else console.log("add", k, "NO BUTTON"); }
// kanban initiative move
await p.goto(`${B}/lab/planner?view=kanban&level=initiative`, { waitUntil: "networkidle" });
const card = p.locator('[data-column="not_started"] [draggable]').first();
if (await card.count()) { await card.dragTo(p.locator('[data-column="in_progress"]')); console.log("kanban ini:", await toast(p)); }
await p.goto(`${B}/lab/planner?view=kanban&level=task`, { waitUntil: "networkidle" });
const tc = p.locator('[data-column="to_do"] [draggable]').first();
if (await tc.count()) { await tc.dragTo(p.locator('[data-column="done"]')); console.log("kanban task:", await toast(p)); }
// horizons drag
await p.goto(`${B}/lab/planner?start=initiative`, { waitUntil: "networkidle" });
const t1 = p.locator('[data-horizon="d90"] [data-key]').first();
if (await t1.count()) { await t1.dragTo(p.locator('[data-horizon="week"]')); console.log("horizon drag:", await toast(p)); } else console.log("no d90 task");
// timeline drag
await p.goto(`${B}/lab/planner?view=timeline`, { waitUntil: "networkidle" });
const bar = p.locator("[data-bar]").nth(3); const bb = await bar.boundingBox();
if (bb) { await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x + bb.width / 2 + 60, bb.y + bb.height / 2, { steps: 5 }); await p.mouse.up(); console.log("timeline drag:", await toast(p)); }
// outline date + owner
await p.goto(`${B}/lab/planner?view=outline`, { waitUntil: "networkidle" });
const dc = p.locator('input[type="date"]').first(); await dc.fill("2027-04-30"); console.log("date:", await toast(p));
// compare
await p.goto(`${B}/lab/planner?start=unit`, { waitUntil: "networkidle" });
await p.getByRole("button", { name: /Filter/ }).click(); await p.getByLabel("Compare with").selectOption({ label: "Security Operations" }); await p.waitForTimeout(500);
console.log("compare:", (await p.getByTestId("lab-compare").textContent())?.slice(0, 300));
await p.screenshot({ path: "parity-out/lab-compare.png", fullPage: true });
console.log(errs.join("\n") || "no page errors");
await b.close();
