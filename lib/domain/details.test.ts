import { describe, it, expect } from "vitest";
import { cadenceDue, progress, formatValue } from "./okr";
import { canEditObjective, targetError } from "./okrEdit";

describe("objective details (F2, F3)", () => {
  it("is due by cadence", () => {
    expect(cadenceDue("weekly", null, "2026-12-07")).toBe(true);
    expect(cadenceDue("weekly", "2026-12-07", "2026-12-07")).toBe(false);
    expect(cadenceDue("weekly", "2026-11-30", "2026-12-07")).toBe(true);
    expect(cadenceDue("biweekly", "2026-11-30", "2026-12-07")).toBe(false);
    expect(cadenceDue("biweekly", "2026-11-23", "2026-12-07")).toBe(true);
    expect(cadenceDue("monthly", "2026-11-16", "2026-12-07")).toBe(false);
    expect(cadenceDue("monthly", "2026-11-09", "2026-12-07")).toBe(true);
  });
  it("scores a range and a milestone", () => {
    const r = { startValue: 90, target: 95, direction: "between" as const };
    expect(progress(r, 92)).toBe(100);
    expect(progress(r, 97)).toBe(0);
    expect(targetError("between", 95, 90)).toBe("okrEdit.err.range");
    expect(progress({ startValue: 0, target: 1, direction: "increase" }, 1)).toBe(100);
    expect(formatValue(1, "milestone")).toBe("Done");
    expect(formatValue(0, "milestone")).toBe("Not done");
  });
  it("lets co-owners edit", () => {
    const a = { personId: "p2", admin: false, viewer: false, leadOf: [] as string[] };
    expect(canEditObjective(a as never, { unitId: "u", ownerId: "p1" })).toBe(false);
    expect(canEditObjective(a as never, { unitId: "u", ownerId: "p1", coOwnerIds: ["p2"] })).toBe(true);
  });
});
