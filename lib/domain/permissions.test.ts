import { describe, it, expect } from "vitest";
import { canManageOrg, canEditUnit } from "./permissions";

const admin = { personId: "a", isAdmin: true, leadOf: [] };
const lead = { personId: "l", isAdmin: false, leadOf: ["u2"] };
const member = { personId: "m", isAdmin: false, leadOf: [] };

describe("permissions", () => {
  it("org: admins only", () => {
    expect([canManageOrg(admin), canManageOrg(lead), canManageOrg(member)]).toEqual([true, false, false]);
  });
  it("units: admins and that unit's leaders", () => {
    expect([canEditUnit(admin, "u3"), canEditUnit(lead, "u2"), canEditUnit(lead, "u3"), canEditUnit(member, "u2")]).toEqual([true, true, false, false]);
  });
});
