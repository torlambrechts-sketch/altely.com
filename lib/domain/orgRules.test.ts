import { describe, expect, it } from "vitest";
import { rulesOf, rulesPreview } from "./orgRules";
import { sendBlockers } from "./approval";
import { canCreateObjective } from "./okrEdit";

describe("org rules (P13)", () => {
  it("has the spec defaults and a preview line per setting", () => {
    const r = rulesOf({});
    expect(r).toEqual({ supportsRequired: true, membersCreate: false, reminders: true, missed: true, digest: true });
    expect(rulesPreview({ ...r, digest: false })).toContain("rules.pv.digestOff");
  });
  it("the supports rule can be switched off; members may create for their own team when allowed", () => {
    expect(sendBlockers({ top: false, supportsKrId: null, krs: [{ startValue: 0, target: 1 }], supportsRequired: false })).toEqual([]);
    const m = { personId: "p", isAdmin: false, leadOf: [], memberOf: ["t"] };
    expect(canCreateObjective(m, "t")).toBe(false);
    expect(canCreateObjective({ ...m, membersCreate: true }, "t")).toBe(true);
    expect(canCreateObjective({ ...m, membersCreate: true }, "x")).toBe(false);
  });
});
