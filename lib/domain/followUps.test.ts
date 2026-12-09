import { describe, it, expect } from "vitest";
import { canAddFollowUp, canAccept, canFinish, isOverdue, followUpSummary, type FollowUp } from "./followUps";

const a = (id: string) => ({ personId: id, isAdmin: false, leadOf: [] });
const kr = { ownerId: "PW", contributorIds: ["EB"] };
const ask: FollowUp = { kind: "ask", status: "open", ownerId: "PW", toUnitId: "soc", dueOn: "2026-12-10" };
const action: FollowUp = { kind: "action", status: "open", ownerId: "EB", toUnitId: null, dueOn: "2026-12-01" };

describe("follow-ups", () => {
  it("owner and contributors add follow-ups", () => {
    expect(canAddFollowUp(a("PW"), kr)).toBe(true);
    expect(canAddFollowUp(a("EB"), kr)).toBe(true);
    expect(canAddFollowUp(a("SO"), kr)).toBe(false);
  });
  it("the asked team accepts and finishes an ask; the asker does not", () => {
    expect(canAccept(ask, ["soc"])).toBe(true);
    expect(canAccept(ask, ["de"])).toBe(false);
    expect(canAccept({ ...ask, status: "accepted" }, ["soc"])).toBe(false);
    expect(canFinish(a("SO"), { ...ask, status: "accepted" }, kr, ["soc"])).toBe(true);
    expect(canFinish(a("PW"), ask, kr, ["de"])).toBe(false);
  });
  it("an action is finished by its owner or the key result's owner", () => {
    expect(canFinish(a("EB"), action, kr, [])).toBe(true);
    expect(canFinish(a("PW"), action, kr, [])).toBe(true);
    expect(canFinish(a("KN"), action, kr, [])).toBe(false);
    expect(canFinish(a("EB"), { ...action, status: "done" }, kr, [])).toBe(false);
  });
  it("overdue and the summary count open items only", () => {
    expect(isOverdue(action, "2026-12-09")).toBe(true);
    expect(isOverdue({ ...action, status: "done" }, "2026-12-09")).toBe(false);
    expect(followUpSummary([ask, action, { ...action, status: "done" }], "2026-12-09")).toEqual({ asks: 1, actions: 1, overdue: true });
  });
});
