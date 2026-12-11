import { describe, it, expect } from "vitest";
import { canJoinSession, voteError, rankIdeas, pollSummary, mergeVotes } from "./session";

const a = (o: Partial<{ isAdmin: boolean; leadOf: string[] }> = {}) => ({ personId: "p", isAdmin: false, leadOf: [], ...o });

describe("team planning session", () => {
  it("lets members, leads above and admins join", () => {
    expect(canJoinSession(a(), "u3", ["u3"], ["u1"])).toBe(true);
    expect(canJoinSession(a({ leadOf: ["u1"] }), "u3", [], ["u1"])).toBe(true);
    expect(canJoinSession(a({ isAdmin: true }), "u3", [], [])).toBe(true);
    expect(canJoinSession(a(), "u3", ["u7"], ["u1"])).toBe(false);
  });
  it("gives each person 3 dot votes, one per idea", () => {
    expect(voteError(0, false)).toBeNull();
    expect(voteError(2, true)).toBe("session.err.voted");
    expect(voteError(3, false)).toBe("session.err.noVotes");
  });
  it("ranks ideas by votes and marks the top 3 with votes", () => {
    const d = (n: number) => new Date(2026, 0, n);
    const r = rankIdeas([
      { id: "a", votes: 1, createdAt: d(1), objectiveId: null }, { id: "b", votes: 4, createdAt: d(2), objectiveId: null },
      { id: "c", votes: 1, createdAt: d(0), objectiveId: null }, { id: "d", votes: 0, createdAt: d(3), objectiveId: null },
    ]);
    expect(r.map((x) => [x.id, x.top])).toEqual([["b", true], ["c", true], ["a", true], ["d", false]]);
  });
  it("flags a confidence spread wider than 4", () => {
    expect(pollSummary([])).toMatchObject({ n: 0, avg: null, wide: false });
    expect(pollSummary([7, 8, 6])).toMatchObject({ n: 3, avg: 7, spread: 2, wide: false });
    expect(pollSummary([2, 9])).toMatchObject({ spread: 7, wide: true });
  });
});

describe("capacityCheck (P14)", () => {
  it("compares planned hours with people × weeks × 8 hours; amber above 85 %, red above 100 %", async () => {
    const { capacityCheck } = await import("./session");
    expect(capacityCheck(400, 5, 13)).toEqual({ planned: 400, capacity: 520, pct: 77, tone: "on" });
    expect(capacityCheck(480, 5, 13).tone).toBe("risk");
    expect(capacityCheck(600, 5, 13).tone).toBe("off");
    expect(capacityCheck(10, 0, 13)).toEqual({ planned: 10, capacity: 0, pct: 999, tone: "off" });
  });
});

describe("merging duplicate ideas (P14)", () => {
  it("moves votes, and hands back a vote when the person already voted on the kept idea", () => {
    expect(mergeVotes([{ id: "v1", personId: "a" }, { id: "v2", personId: "b" }], ["b"])).toEqual({ move: ["v1"], drop: ["v2"] });
  });
});
