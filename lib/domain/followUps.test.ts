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

describe("follow-up page", () => {
  const base = { ownerId: "me", toUnitId: null, dueOn: "2026-12-10", status: "open" as const };
  it("knows why an item is mine", async () => {
    const { whyMine } = await import("./followUps");
    expect(whyMine({ ...base, kind: "action" }, "me", [])).toBe("action");
    expect(whyMine({ ...base, kind: "action", ownerId: "x" }, "me", [])).toBeNull();
    expect(whyMine({ ...base, kind: "ask", ownerId: "x", toUnitId: "u3" }, "me", ["u3"])).toBe("toUs");
    expect(whyMine({ ...base, kind: "ask", toUnitId: "u4" }, "me", ["u3"])).toBe("sent");
    expect(whyMine({ ...base, kind: "ask", toUnitId: "u3", status: "done" }, "me", ["u3"])).toBeNull();
  });
  it("orders overdue first, then by due day, done last", async () => {
    const { followOrder } = await import("./followUps");
    const xs = [
      { id: "done", status: "done" as const, dueOn: "2026-12-01" },
      { id: "later", status: "open" as const, dueOn: "2026-12-20" },
      { id: "soon", status: "accepted" as const, dueOn: "2026-12-11" },
      { id: "late", status: "open" as const, dueOn: "2026-12-08" },
    ];
    expect([...xs].sort(followOrder("2026-12-10")).map((x) => x.id)).toEqual(["late", "soon", "later", "done"]);
  });
});

describe("declined asks (AC10)", () => {
  const ask = { kind: "ask" as const, status: "open" as const, ownerId: "me", toUnitId: "u2", dueOn: "2026-12-01" };
  it("lets the asked team decline, closes the ask and raises the risk flag", async () => {
    const { canDecline, riskFlag, isOverdue, followUpSummary, whyMine } = await import("./followUps");
    expect(canDecline(ask, ["u2"])).toBe(true);
    expect(canDecline(ask, ["u1"])).toBe(false);
    const d = { ...ask, status: "declined" as const };
    expect(canDecline(d, ["u2"])).toBe(false);
    expect(riskFlag([ask])).toBe(false);
    expect(riskFlag([d])).toBe(true);
    expect(isOverdue(d, "2026-12-10")).toBe(false);
    expect(followUpSummary([d], "2026-12-10")).toEqual({ asks: 0, actions: 0, overdue: false });
    expect(whyMine(d, "me", [])).toBe("sent");
    expect(whyMine(d, "x", ["u2"])).toBeNull();
  });
});
