import { describe, it, expect } from "vitest";
import { isMuted, isWeekday, dueReminders, missedReminders, worsened } from "./notify";
import type { Kr, CheckIn } from "./okr";

const kr = (id: string, ownerId: string): Kr => ({ id, objectiveId: "o", unitId: "u", title: id, ownerId, contributorIds: [], format: "count", startValue: 0, target: 10 });
const ci = (krId: string, week: string): CheckIn => ({ id: krId + week, keyResultId: krId, authorId: null, week, value: 1, status: "on_track", note: "", createdAt: new Date() });

describe("notifications", () => {
  it("never mutes asks", () => {
    expect(isMuted("ask", ["ask"])).toBe(false);
    expect(isMuted("checkin_due", ["checkin_due"])).toBe(true);
  });
  it("runs on weekdays only", () => {
    expect([0, 1, 5, 6].map(isWeekday)).toEqual([false, true, true, false]);
  });
  it("reminds owners of key results not checked in this week", () => {
    const r = dueReminders([kr("a", "p1"), kr("b", "p1"), kr("c", "p2")], [ci("a", "2026-12-07"), ci("c", "2026-12-07")], "2026-12-07");
    expect(r).toEqual([{ personId: "p1", krs: [expect.objectContaining({ id: "b" })] }]);
  });
  it("finds last week's misses and second misses", () => {
    const krs = [kr("a", "p1"), kr("b", "p2"), kr("c", "p3")];
    const cis = [ci("a", "2026-12-07"), ci("b", "2026-11-30")];
    const r = missedReminders(krs, cis, "2026-12-14");
    expect(r.map((x) => [x.kr.id, x.twice])).toEqual([["b", false], ["c", true]]);
  });
  it("tells when the status gets worse", () => {
    expect(worsened("on_track", "at_risk")).toBe(true);
    expect(worsened("off_track", "at_risk")).toBe(false);
    expect(worsened(null, "off_track")).toBe(true);
    expect(worsened("at_risk", "on_track")).toBe(false);
  });
});

describe("subjectOf (F12 inbox by object)", () => {
  it("reads the item from the link", async () => {
    const { subjectOf } = await import("./notify");
    expect(subjectOf("home?tab=team&open=kr:k1")).toEqual({ kind: "kr", id: "k1" });
    expect(subjectOf("execution?open=obj:o2&x=1")).toEqual({ kind: "obj", id: "o2" });
    expect(subjectOf("home?tab=me")).toBeNull();
  });
});
