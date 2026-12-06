import { describe, it, expect } from "vitest";
import { compareGuardrail, departmentChecks, strategyUnit, nextStatus, compareSnapshots } from "./department";

describe("guardrails can only be stricter", () => {
  it("Minimum gross margin: 20 % vs 28 % is looser, 31 % is stricter, 28 % is same", () => {
    expect(compareGuardrail("Minimum gross margin on new deals", "28 %", "20 %")).toBe("looser");
    expect(compareGuardrail("Minimum gross margin on new deals", "28 %", "31 %")).toBe("stricter");
    expect(compareGuardrail("Minimum gross margin on new deals", "28 %", "28 %")).toBe("same");
  });
  it("others: lower is stricter; no company counterpart is New", () => {
    expect(compareGuardrail("Maximum share", "5 %", "4 %")).toBe("stricter");
    expect(compareGuardrail("Capex per year", "≤ € 3 m", "≤ € 4 m")).toBe("looser");
    expect(compareGuardrail("Maximum discount", null, "15 %")).toBe("new");
  });
});

describe("department checks and lifecycle", () => {
  it("flags unlinked objectives", () => {
    const c = departmentChecks({ pillarIds: ["a"], partPillarIds: ["a"], objectives: [{ supportsId: null, runTheBusiness: false }, { supportsId: null, runTheBusiness: true }], guardrails: [], charter: "x" });
    expect(c.filter((x) => !x.ok).map((x) => x.key)).toEqual(["linked"]);
  });
  it("teams use their department's strategy", () => {
    const U = [{ id: "g", parentId: null, type: "group" as const }, { id: "d", parentId: "g", type: "department" as const }, { id: "t", parentId: "d", type: "team" as const }];
    expect(strategyUnit(U, "t")?.id).toBe("d");
    expect(strategyUnit(U, "g")).toBeNull();
  });
  it("Draft → Sent → Approved; Propose starts a draft", () => {
    expect(nextStatus("draft", "send")).toBe("sent");
    expect(nextStatus("sent", "approve")).toBe("approved");
    expect(nextStatus("approved", "propose")).toBe("draft");
    expect(nextStatus("draft", "approve")).toBeNull();
  });
  it("compares snapshots section by section", () => {
    const s = compareSnapshots(
      { foundation: { charter: "A" }, items: [{ section: "guardrail", key: "Min", text: "", value: "28 %" }], objectives: [] },
      { foundation: { charter: "B" }, items: [{ section: "guardrail", key: "Min", text: "", value: "30 %" }], objectives: [{ id: "o", name: "New", supportsId: null, runTheBusiness: false }] },
    );
    expect(s.filter((x) => x.changed).map((x) => x.section)).toEqual(["overview", "guardrail", "objectives"]);
  });
});
