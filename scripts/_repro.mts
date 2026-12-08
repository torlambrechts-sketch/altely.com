import { chromium } from "playwright";
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const B = process.env.B ?? "https://betelos.vercel.app";
await p.goto(`${B}/northwind/lab/planner?edit=1`, { waitUntil: "networkidle" });
const comp = p.getByTestId("lab-composer");
const state = async (label: string) => console.log(label, "| composer open:", await comp.count(), "| toasts:", JSON.stringify(await p.getByRole("status").allTextContents()));
// pick objective, then initiative
await p.locator('[data-card="Grow managed-services revenue in DACH"]').click();
await p.locator('[data-card="Partner program DACH"]').click();
console.log("tasks col:", await p.locator('[data-col="task"]').count(), "task + buttons:", await p.locator('[data-col="task"]').getByRole("button", { name: /Task/ }).count());
for (const [col, word] of [["key_result", "Key result"], ["initiative", "Initiative"], ["task", "Task"]]) {
  await p.locator(`[data-col="${col}"]`).getByRole("button", { name: `+ ${word}` }).click();
  await state(`after + ${word}`);
  const name = comp.getByRole("textbox", { name: /Name of the new/ });
  await name.fill(`Repro ${word}`);
  await name.press("Enter");
  await p.waitForTimeout(2500);
  await state(`after Enter ${word}`);
  console.log("  in column:", await p.locator(`[data-col="${col}"]`).getByText(`Repro ${word}`).count());
}
// Esc
await p.locator('[data-col="task"]').getByRole("button", { name: "+ Task" }).click();
await comp.getByRole("textbox", { name: /Name of the new/ }).press("Escape");
await state("after Esc");
// Esc from owner select / date
await p.locator('[data-col="task"]').getByRole("button", { name: "+ Task" }).click();
await comp.getByRole("combobox", { name: "Owner" }).focus(); await p.keyboard.press("Escape");
await state("after Esc on owner");
await p.mouse.click(5, 300);
await state("after click outside");
console.log(errs.join("\n") || "no errors");
await b.close();
