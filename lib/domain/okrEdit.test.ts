import { describe, it, expect } from "vitest";
import { canCreateObjective, canEditObjective, creatableUnits, cleanContributors, contributorDiff, mergeFields, krPreview } from "./okrEdit";

const admin = { personId: "a", isAdmin: true, leadOf: [] };
const lead = { personId: "l", isAdmin: false, leadOf: ["u7"] };
const member = { personId: "m", isAdmin: false, leadOf: [] };

describe("OKR editing rules", () => {
  it("admins and unit leads create objectives", () => {
    expect(canCreateObjective(admin, "u1")).toBe(true);
    expect(canCreateObjective(lead, "u7")).toBe(true);
    expect(canCreateObjective(lead, "u1")).toBe(false);
    expect(canCreateObjective(member, "u7")).toBe(false);
    expect(creatableUnits(lead, [{ id: "u1" }, { id: "u7" }])).toEqual([{ id: "u7" }]);
  });
  it("the objective's owner also edits it", () => {
    expect(canEditObjective(member, { unitId: "u7", ownerId: "m" })).toBe(true);
    expect(canEditObjective(member, { unitId: "u7", ownerId: "x" })).toBe(false);
    expect(canEditObjective(member, { unitId: "u7", ownerId: null })).toBe(false);
    expect(canEditObjective(lead, { unitId: "u7", ownerId: null })).toBe(true);
  });
  it("cleans and diffs contributors", () => {
    expect(cleanContributors(["a", "b", "a", "o"], "o")).toEqual(["a", "b"]);
    expect(contributorDiff(["a", "b"], ["b", "c"])).toEqual({ add: ["c"], remove: ["a"] });
  });
});

import { targetError, baselineLocked } from "./okrEdit";
describe("key result rules", () => {
  it("checks the target against the direction", () => {
    expect(targetError("increase", 0, 10)).toBeNull();
    expect(targetError("increase", 10, 10)).toBe("okrEdit.err.increase");
    expect(targetError("decrease", 10, 12)).toBe("okrEdit.err.decrease");
    expect(targetError("decrease", 10, 4)).toBeNull();
    expect(targetError("above", 50, 50)).toBeNull();
  });
  it("locks the baseline at the first check-in", () => {
    expect(baselineLocked(0)).toBe(false);
    expect(baselineLocked(1)).toBe(true);
  });
});

describe("mergeFields (AC20, saved per field)", () => {
  it("keeps someone else's change to a field I did not touch", () => {
    const r = mergeFields({ title: "A", target: 10 }, { title: "B", target: 10 }, { title: "A", target: 12 });
    expect(r.conflicts).toEqual([]);
    expect(r.merged).toEqual({ title: "B", target: 12 });
  });
  it("refuses only when we both changed the same field differently", () => {
    expect(mergeFields({ title: "A" }, { title: "B" }, { title: "C" }).conflicts).toEqual(["title"]);
    expect(mergeFields({ title: "A" }, { title: "B" }, { title: "B" }).conflicts).toEqual([]);
    expect(mergeFields({ ids: ["x", "y"] }, { ids: ["y", "x"] }, { ids: ["x", "y"] }).conflicts).toEqual([]);
  });
});

describe("krPreview (slice 58b)", () => {
  const p = { startOn: "2026-01-01", endOn: "2026-04-01" };
  it("is a straight line from baseline to target", () => {
    const r = krPreview({ start: 0, target: 90, direction: "increase", ...p, today: "2026-02-15" });
    expect(r.week).toBe(7);
    expect(r.expected).toBeCloseTo(45, 0);
  });
  it("has no expected value for ranges, thresholds or before the period starts", () => {
    expect(krPreview({ start: 0, target: 9, direction: "between", ...p, today: "2026-02-01" }).expected).toBeNull();
    expect(krPreview({ start: 0, target: 9, direction: "increase", ...p, today: "2025-12-01" }).expected).toBeNull();
  });
});
