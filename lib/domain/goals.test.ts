import { describe, it, expect } from "vitest";
import { goalHealth, smartChecks, managerOf } from "./goals";

describe("goals", () => {
  it("status from progress and deadline", () => {
    expect(goalHealth(100, "2026-12-31", "2026-12-06")).toBe("completed");
    expect(goalHealth(70, "2026-12-31", "2026-12-06")).toBe("on_track");
    expect(goalHealth(33, "2027-03-31", "2026-12-06")).toBe("on_track");
    expect(goalHealth(40, "2026-12-31", "2026-12-06")).toBe("at_risk");
    expect(goalHealth(20, "2027-03-31", "2026-12-06")).toBe("at_risk");
    expect(goalHealth(20, "2026-12-31", "2026-12-06")).toBe("off_track");
  });
  it("SMART checks", () => {
    const g = { name: "Deliver the area’s strategic objectives", kind: "performance", keyResultId: "k1", due: "2026-12-31", metric: { label: "KRs on track", base: 0, target: 85 } };
    expect(smartChecks(g)).toMatchObject({ passed: 4, total: 5 });
    expect(smartChecks({ ...g, checked: ["ach"] }).passed).toBe(5);
    expect(smartChecks({ ...g, name: "Improve quality", keyResultId: null, due: null }).passed).toBe(1);
  });
  it("manager is the unit lead, or the lead above for a unit lead", () => {
    const units = [{ id: "g", parentId: null, leadId: "TL" }, { id: "d", parentId: "g", leadId: "MO" }];
    expect(managerOf("PW", "d", units)).toBe("MO");
    expect(managerOf("MO", "d", units)).toBe("TL");
    expect(managerOf("TL", "g", units)).toBeNull();
  });
});
