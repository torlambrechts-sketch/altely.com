import { describe, expect, it } from "vitest";
import { sendBlockers, ancestors, canReview, approvedState, newState, setState } from "./approval";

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
  it("drafts and approves by period", () => {
    expect([newState("next"), newState("current"), approvedState("next"), approvedState("current")]).toEqual(["draft", "published", "approved", "published"]);
  });
  it("a team's set takes the state of its least advanced objective (P11)", () => {
    expect(setState(["approved", "draft", "in_review"])).toBe("draft");
    expect(setState(["approved", "published"])).toBe("approved");
    expect(setState([])).toBe("draft");
  });
});
