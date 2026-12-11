import { describe, expect, it } from "vitest";
import { sendBlockers, ancestors, canReview, approvedState, newState, setState, reviewerUnits, approveStep, reviewDueOn } from "./approval";

const units = [{ id: "co", parentId: null }, { id: "dep", parentId: "co" }, { id: "team", parentId: "dep" }];
const a = (o: Partial<{ isAdmin: boolean; leadOf: string[] }>) => ({ personId: "p", isAdmin: false, leadOf: [], ...o });

describe("approval", () => {
  it("blocks Send to review without a supports link (AC2) or good key results (AC3)", () => {
    expect(sendBlockers({ top: false, supportsKrId: null, krs: [] })).toEqual(["noSupports", "noKrs"]);
    expect(sendBlockers({ top: true, supportsKrId: null, krs: [{ startValue: 2, target: 2 }] })).toEqual(["sameTarget"]);
    expect(sendBlockers({ top: false, supportsKrId: "k", krs: [{ startValue: 0, target: 3 }] })).toEqual([]);
  });
  it("lets admins and leads above the unit review", () => {
    expect(ancestors(units, "team")).toEqual(["dep", "co"]);
    expect(canReview(a({ leadOf: ["dep"] }), { unitId: "team" }, units)).toBe(true);
    expect(canReview(a({ leadOf: ["team"] }), { unitId: "team" }, units)).toBe(false);
    expect(canReview(a({ leadOf: ["co"] }), { unitId: "co" }, units)).toBe(false);
    expect(canReview(a({ isAdmin: true }), { unitId: "co" }, units)).toBe(true);
  });
  it("assigns reviewers by the setting: department lead, CEO or both (F9)", () => {
    expect(reviewerUnits(units, "team", "lead")).toEqual(["dep"]);
    expect(reviewerUnits(units, "team", "ceo")).toEqual(["co"]);
    expect(reviewerUnits(units, "team", "both")).toEqual(["dep", "co"]);
    expect(reviewerUnits(units, "dep", "both")).toEqual(["co"]);
    expect(reviewerUnits(units, "co", "both")).toEqual([]);
    expect(canReview(a({ leadOf: ["co"] }), { unitId: "team" }, units, "lead")).toBe(false);
    expect(canReview(a({ leadOf: ["co"] }), { unitId: "team" }, units, "ceo")).toBe(true);
  });
  it("approves when any one approves, or when all have approved (F9)", () => {
    const base = { reviewers: ["d", "c"], approvedBy: [], isAdmin: false };
    expect(approveStep({ ...base, rule: "any", me: "d" }).done).toBe(true);
    expect(approveStep({ ...base, rule: "all", me: "d" })).toEqual({ approvedBy: ["d"], done: false });
    expect(approveStep({ ...base, rule: "all", approvedBy: ["d"], me: "c" }).done).toBe(true);
    expect(approveStep({ ...base, rule: "all", me: "x", isAdmin: true }).done).toBe(true);
    expect(reviewDueOn("2026-12-28")).toBe("2027-01-04");
  });
  it("drafts and approves by period", () => {
    expect([newState("next"), newState("current"), approvedState("next"), approvedState("current")]).toEqual(["draft", "published", "approved", "published"]);
  });
  it("a team's set takes the state of its least advanced objective (P11)", () => {
    expect(setState(["approved", "draft", "in_review"])).toBe("draft");
    expect(setState(["approved", "published"])).toBe("approved");
    expect(setState([])).toBe("draft");
  });
});
