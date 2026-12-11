import { describe, it, expect } from "vitest";
import { limitsOf, overHardCap, limitsError, tagsNotAllowed } from "./limits";
import { needsApproval } from "./changes";
import { objectiveHints } from "./quality";

describe("limits and approvals (P13)", () => {
  it("fills the defaults and checks the hard cap", () => {
    expect(limitsOf({})).toEqual({ objectives: 3, krsMax: 5, hardCap: null, targetApproval: "committed", tags: [], okrHours: 8, reviewer: "both", reviewRule: "any" });
    expect(overHardCap(4, { hardCap: null })).toBe(false);
    expect(overHardCap(4, { hardCap: 4 })).toBe(true);
    expect(overHardCap(3, { hardCap: 4 })).toBe(false);
    expect(limitsError({ objectives: 3, krsMax: 5, hardCap: 2, targetApproval: "all", tags: [], okrHours: 8, reviewer: "both", reviewRule: "any" })).toBe("limits.err.cap");
    expect(limitsError({ objectives: 3, krsMax: 1, hardCap: null, targetApproval: "all", tags: [], okrHours: 8, reviewer: "both", reviewRule: "any" })).toBe("limits.err.range");
    expect(limitsError(limitsOf({}))).toBeNull();
  });
  it("uses the org's soft limits in the hints and its approval mode for target changes", () => {
    expect(objectiveHints({ title: "Win the Hamburg market", top: true, krs: 4, siblings: 3 }, { objectives: 2, krsMax: 3 })).toEqual(["tooManyKrs", "tooManyObjectives"]);
    expect(needsApproval({ committed: false, running: true, approver: false }, "all")).toBe(true);
    expect(needsApproval({ committed: true, running: true, approver: false }, "none")).toBe(false);
    expect(needsApproval({ committed: true, running: true, approver: false })).toBe(true);
  });
  it("a locked tag list refuses other tags; an empty list allows any (F2)", () => {
    expect(tagsNotAllowed(["DACH", "x"], { tags: [] })).toEqual([]);
    expect(tagsNotAllowed(["dach", "Growth"], { tags: ["DACH", "Partners"] })).toEqual(["Growth"]);
  });
  it("OKR hours per person per week default to 8 and must be 1–40 (P14)", () => {
    expect(limitsOf({ limits: { okrHours: 12 } }).okrHours).toBe(12);
    expect(limitsError({ ...limitsOf({}), okrHours: 0 })).toBe("limits.err.range");
    expect(limitsError({ ...limitsOf({}), okrHours: 40 })).toBeNull();
  });
});
