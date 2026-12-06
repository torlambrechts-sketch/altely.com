import { describe, it, expect } from "vitest";
import { builderChecks, builderScore, blockersOf, blockedObjectives, monthsBetween, datePct, frameworkTerms, type Dep } from "./map";

describe("strategy builder", () => {
  it("flags gaps and scores", () => {
    const c = builderChecks({ vision: "v", purpose: "p", ambitionCount: 1, pillars: [{ id: "a" }, { id: "b" }, { id: "c" }],
      objectives: [{ id: "o", pillarId: "a", unitId: null, ownerId: null, runTheBusiness: false }],
      keyResults: [{ objectiveId: "o", ownerId: "x", baseline: 0, target: 0 }], initiatives: [] });
    expect(c.filter((x) => !x.ok).map((x) => x.key)).toEqual(["pillarObjectives", "objectiveOwners", "krTargets", "objectiveInitiatives"]);
    expect(builderScore(c)).toBe(50);
  });
});

describe("dependencies", () => {
  const deps: Dep[] = [
    { id: "1", fromType: "task", fromId: "t", toType: "initiative", toId: "i1", kind: "blocks", status: "active" },
    { id: "2", fromType: "initiative", fromId: "i1", toType: "initiative", toId: "i2", kind: "depends_on", status: "broken" },
    { id: "3", fromType: "initiative", fromId: "i3", toType: "initiative", toId: "i2", kind: "depends_on", status: "active" },
  ];
  it("finds blockers and blocked objectives", () => {
    expect(blockersOf(deps, "initiative", "i1").map((b) => b.id)).toEqual(["t", "i2"]);
    expect(blockersOf(deps, "initiative", "i3")).toEqual([]);
    expect([...blockedObjectives(deps, [{ id: "i1", objectiveId: "o1" }, { id: "i3", objectiveId: "o2" }]).keys()]).toEqual(["o1"]);
  });
});

describe("timeline and frameworks", () => {
  it("builds a month scale", () => {
    const m = monthsBetween([{ start: "2026-10-15", due: "2027-01-31" }], new Date("2026-12-06"));
    expect(m.map((d) => d.getMonth())).toEqual([9, 10, 11, 0, 1]);
    expect(datePct("2026-10-01", m)).toBe(0);
  });
  it("maps level names to UI text", () => {
    const t = frameworkTerms({ pillar: ["Perspective", "Perspectives"], obj: ["Strategic objective", "Strategic objectives"], kr: ["Measure", "Measures"], ini: ["Initiative", "Initiatives"], ambition: ["Vision", "Vision"], kpi: ["KPI", "KPIs"] });
    expect(t["plan.type.pillar"]).toBe("Perspective");
    expect(t["fnd.tab.pillars"]).toBe("Perspectives");
    expect(t["plan.type.key_result"]).toBe("Measure");
  });
});
