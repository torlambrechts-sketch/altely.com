import { describe, expect, it } from "vitest";
import { canApproveChange, needsApproval, isStale, attention } from "./changes";

const units = [{ id: "co", parentId: null }, { id: "dep", parentId: "co" }, { id: "team", parentId: "dep" }];
const a = (leadOf: string[], isAdmin = false) => ({ personId: "p", isAdmin, leadOf });

describe("mid-cycle changes (F10, AC12)", () => {
  it("lets leads of the unit or above approve", () => {
    expect(canApproveChange(a(["team"]), "team", units)).toBe(true);
    expect(canApproveChange(a(["co"]), "team", units)).toBe(true);
    expect(canApproveChange(a([]), "team", units)).toBe(false);
    expect(canApproveChange(a([], true), "team", units)).toBe(true);
  });
  it("asks for approval only on committed, running OKRs", () => {
    expect(needsApproval({ committed: true, running: true, approver: false })).toBe(true);
    expect(needsApproval({ committed: false, running: true, approver: false })).toBe(false);
    expect(needsApproval({ committed: true, running: false, approver: false })).toBe(false);
    expect(needsApproval({ committed: true, running: true, approver: true })).toBe(false);
  });
  it("finds stale key results and why they need attention", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(isStale(new Date("2026-11-20T12:00:00Z"), now)).toBe(true);
    expect(isStale(new Date("2026-12-01T12:00:00Z"), now)).toBe(false);
    expect(isStale(null, now, "2026-10-05")).toBe(true);
    expect(isStale(null, now, "2026-12-07")).toBe(false);
    expect(attention({ status: "at_risk", stale: true, riskFlag: true, confidenceDrop: false, pendingChange: true })).toEqual(["risk", "stale", "declined", "change"]);
    expect(attention({ status: "on_track", stale: false, riskFlag: false, confidenceDrop: false, pendingChange: false })).toEqual([]);
  });
});

describe("change kinds (F10)", () => {
  it("knows what each approved change sets", async () => {
    const { changePatch } = await import("./changes");
    expect(changePatch({ kind: "target", after: 9, afterText: "" })).toEqual({ target: 9 });
    expect(changePatch({ kind: "due", after: 0, afterText: "2026-12-31" })).toEqual({ dueOn: "2026-12-31" });
    expect(changePatch({ kind: "owner", after: 0, afterText: "p2" })).toEqual({ ownerId: "p2" });
    expect(changePatch({ kind: "weight", after: 3, afterText: "" })).toEqual({ weight: 3 });
    expect(changePatch({ kind: "drop", after: 0, afterText: "" })).toBeNull();
  });
  it("finds the guarded fields an edit changes", async () => {
    const { guardedChanges } = await import("./changes");
    const a = { dueOn: null, ownerId: "p1", weight: 1 };
    expect(guardedChanges(a, a)).toEqual([]);
    expect(guardedChanges(a, { dueOn: "2026-12-31", ownerId: "p2", weight: 2 })).toEqual(["due", "owner", "weight"]);
  });
});
