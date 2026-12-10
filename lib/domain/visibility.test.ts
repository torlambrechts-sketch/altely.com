import { describe, it, expect } from "vitest";
import { canSeeObjective, inTrash, daysLeft, privateError } from "./visibility";

const units = [{ id: "u1", parentId: null }, { id: "u3", parentId: "u1" }, { id: "u7", parentId: "u1" }];
const a = (o: { leadOf?: string[]; isAdmin?: boolean; viewer?: boolean; personId?: string } = {}) => ({ personId: "me", isAdmin: false, leadOf: [], ...o });
const priv = { unitId: "u3", ownerId: "x", visibility: "private" };

describe("visibility and trash", () => {
  it("shows private objectives to the owner, leads up the tree and admins only (AC15)", () => {
    expect(canSeeObjective(a(), priv, units)).toBe(false);
    expect(canSeeObjective(a({ personId: "x" }), priv, units)).toBe(true);
    expect(canSeeObjective(a({ leadOf: ["u1"] }), priv, units)).toBe(true);
    expect(canSeeObjective(a({ leadOf: ["u7"] }), priv, units)).toBe(false);
    expect(canSeeObjective(a({ isAdmin: true }), priv, units)).toBe(true);
  });
  it("limits board viewers to public company objectives (AC24) and hides the trash", () => {
    expect(canSeeObjective(a({ viewer: true }), { unitId: "u1", ownerId: null }, units)).toBe(true);
    expect(canSeeObjective(a({ viewer: true }), { unitId: "u3", ownerId: null }, units)).toBe(false);
    expect(canSeeObjective(a({ viewer: true }), { unitId: "u1", ownerId: null, visibility: "private" }, units)).toBe(false);
    expect(canSeeObjective(a({ isAdmin: true }), { unitId: "u1", ownerId: null, deletedAt: new Date() }, units)).toBe(false);
  });
  it("keeps deleted objectives for 30 days (AC16); private needs a reason", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(inTrash(new Date("2026-11-15T12:00:00Z"), now)).toBe(true);
    expect(inTrash(new Date("2026-11-01T12:00:00Z"), now)).toBe(false);
    expect(daysLeft(new Date("2026-12-08T12:00:00Z"), now)).toBe(28);
    expect(privateError({ visibility: "private", privateReason: " " })).toBe("visibility.err.reason");
    expect(privateError({ visibility: "public", privateReason: "" })).toBeNull();
  });
});
