import { describe, it, expect } from "vitest";
import { canCreateObjective, canEditObjective, creatableUnits, cleanContributors, contributorDiff } from "./okrEdit";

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
