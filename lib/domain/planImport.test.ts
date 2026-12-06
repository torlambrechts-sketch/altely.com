import { describe, it, expect } from "vitest";
import { parseCsv } from "./csvImport";
import { readPlan } from "./planImport";

describe("plan import", () => {
  it("groups key results under objectives and pillars; lists bad rows", () => {
    const rows = parseCsv(["Pillar\tObjective\tKey result\tBaseline\tTarget\tUnit", "Growth\tWin the Nordics\tNordic revenue\t2\t5\t€m", "Growth\tWin the Nordics\tNew logos\t0\t40\t", "\tGreat place to work\teNPS\t10\t30\t", "Growth\t\tOrphan\t1\t2\t", "Growth\tWin the Nordics\tBad\tx\t2\t"].join("\n"));
    const r = readPlan(rows, "Imported");
    expect(r.plan.map((p) => p.pillar)).toEqual(["Growth", "Imported"]);
    expect(r.plan[0]!.objectives[0]!.keyResults.map((k) => [k.name, k.baseline, k.current, k.target, k.unitLabel])).toEqual([["Nordic revenue", 2, 2, 5, "€m"], ["New logos", 0, 0, 40, ""]]);
    expect(r.errors).toEqual([{ line: 5, code: "missingObjective" }, { line: 6, code: "badNumber", value: "x" }]);
  });
  it("needs an objective column", () => {
    expect(readPlan([["a"]], "x").errors[0]!.code).toBe("noHeader");
  });
});
