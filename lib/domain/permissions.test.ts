import { describe, it, expect } from "vitest";
import { canManageOrg, canEditUnit, canEditStrategy, canEditGovernance, canEditTask } from "./permissions";

const admin = { personId: "a", isAdmin: true, leadOf: [] };
const lead = { personId: "l", isAdmin: false, leadOf: ["u2"] };
const member = { personId: "m", isAdmin: false, leadOf: [] };

describe("permissions", () => {
  it("org and strategy: admins only", () => {
    expect([canManageOrg(admin), canManageOrg(lead), canEditStrategy(member)]).toEqual([true, false, false]);
  });
  it("units: admins and that unit's leaders", () => {
    expect([canEditUnit(lead, "u2"), canEditUnit(lead, "u3"), canEditUnit(member, "u2")]).toEqual([true, false, false]);
  });
  it("governance: admins and leaders", () => {
    expect([canEditGovernance(admin), canEditGovernance(lead), canEditGovernance(member)]).toEqual([true, true, false]);
  });
  it("tasks: owner, leaders, admins", () => {
    expect([canEditTask(member, { ownerId: "m" }), canEditTask(member, { ownerId: "x" }), canEditTask(lead, { ownerId: "x" })]).toEqual([true, false, true]);
  });
});
