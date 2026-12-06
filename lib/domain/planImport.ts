/** Spreadsheet import of a plan: one row per key result, under its objective and (optional) pillar. */
export type ImportedPlan = { pillar: string; objectives: { name: string; keyResults: { name: string; baseline: number; current: number; target: number; unitLabel: string }[] }[] }[];
export type PlanImportError = { line: number; code: "noHeader" | "missingObjective" | "badNumber"; value?: string };

const num = (s: string) => Number(s.replace(/\s/g, "").replace(/,/g, "."));

/**
 * Columns (any order, by header name): pillar, objective, key result, baseline, current, target, unit.
 * Objective is required. A row without a key result adds only the objective. Rows without a pillar go under `fallbackPillar`.
 */
export function readPlan(rows: string[][], fallbackPillar: string) {
  const [head, ...body] = rows;
  const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");
  const col = (...ks: string[]) => (head ?? []).findIndex((h) => ks.includes(norm(h)));
  const ix = { pillar: col("pillar", "theme"), objective: col("objective", "goal"), kr: col("keyresult", "kr", "measure"), baseline: col("baseline", "start"), current: col("current", "now"), target: col("target"), unit: col("unit") };
  const errors: PlanImportError[] = [];
  if (ix.objective < 0) return { plan: [] as ImportedPlan, errors: [{ line: 1, code: "noHeader" } as PlanImportError] };
  const plan: ImportedPlan = [];
  body.forEach((r, i) => {
    const line = i + 2;
    const get = (k: keyof typeof ix) => (ix[k] >= 0 ? (r[ix[k]] ?? "").trim() : "");
    const obj = get("objective");
    if (!obj) return void errors.push({ line, code: "missingObjective" });
    const nums = { baseline: get("baseline") || "0", target: get("target") || "0", current: get("current") || get("baseline") || "0" };
    const bad = Object.values(nums).find((v) => Number.isNaN(num(v)));
    if (bad !== undefined) return void errors.push({ line, code: "badNumber", value: bad });
    const pName = get("pillar") || fallbackPillar;
    const p = plan.find((x) => x.pillar.toLowerCase() === pName.toLowerCase()) ?? (plan.push({ pillar: pName, objectives: [] }), plan[plan.length - 1]!);
    const o = p.objectives.find((x) => x.name.toLowerCase() === obj.toLowerCase()) ?? (p.objectives.push({ name: obj, keyResults: [] }), p.objectives[p.objectives.length - 1]!);
    const kr = get("kr");
    if (kr) o.keyResults.push({ name: kr, baseline: num(nums.baseline), current: num(nums.current), target: num(nums.target), unitLabel: get("unit") });
  });
  return { plan, errors };
}
