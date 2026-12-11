import { describe, it, expect } from "vitest";
import { canManageOrg, canEditUnit, canCheckIn } from "./permissions";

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
  it("owners and contributors check in; others do not", () => {
    const kr = { ownerId: "p1", contributorIds: ["p2"] };
    const a = (id: string, isAdmin = false) => ({ personId: id, isAdmin, leadOf: [] });
    expect(canCheckIn(a("p1"), kr)).toBe(true);
    expect(canCheckIn(a("p2"), kr)).toBe(true);
    expect(canCheckIn(a("p3", true), kr)).toBe(false);
  });
});

import { accessEnded, readOnly, canCheckIn as cci } from "./permissions";
import { canEditObjective as ceo, canCreateObjective as cco } from "./okrEdit";
describe("commenter role and access end date (F13)", () => {
  const commenter = { personId: "p1", isAdmin: false, leadOf: ["u1"], commenter: true };
  it("a commenter changes nothing", () => {
    expect(cci(commenter, { ownerId: "p1", contributorIds: [] })).toBe(false);
    expect(ceo(commenter, { unitId: "u1", ownerId: "p1" })).toBe(false);
    expect(cco(commenter, "u1")).toBe(false);
    expect(readOnly(commenter)).toBe(true);
  });
  it("access ends the day after the date; admins never lose it", () => {
    expect(accessEnded("2026-12-10", "2026-12-10")).toBe(false);
    expect(accessEnded("2026-12-10", "2026-12-11")).toBe(true);
    expect(accessEnded("2026-12-10", "2026-12-11", true)).toBe(false);
    expect(accessEnded(null, "2026-12-11")).toBe(false);
  });
});

describe("canDiscuss (F18)", () => {
  it("lets everyone but board viewers comment, react and resolve", async () => {
    const { canDiscuss } = await import("./permissions");
    expect(canDiscuss({ personId: "p", isAdmin: false, leadOf: [] })).toBe(true);
    expect(canDiscuss({ personId: "p", isAdmin: false, leadOf: [], commenter: true })).toBe(true);
    expect(canDiscuss({ personId: "p", isAdmin: false, leadOf: [], viewer: true })).toBe(false);
  });
});
