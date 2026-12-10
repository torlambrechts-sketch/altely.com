import { describe, it, expect } from "vitest";
import { canCreateObjective, canEditObjective, creatableUnits, cleanContributors, contributorDiff, overwrites } from "./okrEdit";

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

describe("overwrites (AC20, key results)", () => {
  it("flags a field someone else changed that this save would undo", () => {
    expect(overwrites({ title: "A", target: 10 }, { title: "B", target: 10 }, { title: "A", target: 12 })).toEqual(["title"]);
    expect(overwrites({ title: "A", target: 10 }, { title: "A", target: 10 }, { title: "C", target: 12 })).toEqual([]);
    expect(overwrites({ title: "A" }, { title: "B" }, { title: "B" })).toEqual([]);
  });
});
