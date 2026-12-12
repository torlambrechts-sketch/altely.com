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
  it("F13 check in: admin, CEO, the unit's lead, the owner and contributors; nobody else", () => {
    const kr = { ownerId: "p1", contributorIds: ["p2"], unitId: "u2" };
    const a = (id: string, isAdmin = false) => ({ personId: id, isAdmin, leadOf: [] as string[] });
    expect(canCheckIn(a("p1"), kr)).toBe(true);
    expect(canCheckIn(a("p2"), kr)).toBe(true);
    expect(canCheckIn(a("p3"), kr)).toBe(false);
    expect(canCheckIn(a("p3", true), kr)).toBe(true);
    expect(canCheckIn({ ...a("p3"), ceo: true }, kr)).toBe(true);
    expect(canCheckIn(lead, kr)).toBe(true);
    expect(canCheckIn(lead, { ...kr, unitId: "u9" })).toBe(false);
    expect(canCheckIn({ ...a("p3", true), viewer: true }, kr)).toBe(false);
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

describe("F13 edit and delete a key result, initiatives, and one place for every rule", () => {
  it("a key result's owner edits and deletes their own key result, not the objective; the CEO edits everything", async () => {
    const { canEditKr, canEditObjective, canManageInitiative } = await import("./permissions");
    const o = { unitId: "u1", ownerId: "boss" };
    const owner = { personId: "k", isAdmin: false, leadOf: [] };
    expect(canEditKr(owner, o, { ownerId: "k" })).toBe(true);
    expect(canEditKr(owner, o, { ownerId: "x" })).toBe(false);
    expect(canEditObjective(owner, o)).toBe(false);
    expect(canEditKr({ ...owner, commenter: true }, o, { ownerId: "k" })).toBe(false);
    expect(canEditObjective({ ...owner, ceo: true }, o)).toBe(true);
    expect(canManageInitiative({ ...owner, ceo: true }, { unitId: "u1", ownerId: null })).toBe(true);
    expect(canManageInitiative({ personId: "i", isAdmin: false, leadOf: [], viewer: true }, { unitId: "u1", ownerId: "i" })).toBe(false);
  });
  it("every can* rule is exported from permissions.ts", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const dir = path.dirname(new URL(import.meta.url).pathname);
    const perms = await import("./permissions");
    const missing: string[] = [];
    for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))) {
      for (const m of fs.readFileSync(path.join(dir, f), "utf8").matchAll(/export (?:const|function) (can[A-Z]\w*)/g)) if (!(m[1]! in perms)) missing.push(`${f}: ${m[1]}`);
    }
    expect(missing).toEqual([]);
  });
});
