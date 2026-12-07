import { describe, it, expect } from "vitest";
import { quarterWeeks, weekOf, workWeek, dayLoad, sortIssues, scorecardRow } from "./rhythm";

describe("operating rhythm", () => {
  it("has 13 weeks starting on the Monday of the quarter's first week", () => {
    const w = quarterWeeks(new Date("2026-12-06"));
    expect(w).toHaveLength(13);
    expect(w[0]).toBe("2026-09-28");
    expect(weekOf("2026-12-03", w)).toBe(9);
  });
  it("finds the working week", () => {
    expect(workWeek(new Date("2026-12-03"))).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(workWeek(new Date("2026-12-06"))[0]).toBe("2026-12-07");
  });
  it("flags days over capacity", () => {
    const l = dayLoad(["2026-12-07"], [{ plannedOn: "2026-12-07", estimate: 5 }, { plannedOn: "2026-12-07", estimate: 3 }], 6);
    expect(l[0]).toMatchObject({ hours: 8, over: true });
  });
  it("ranks issues and builds a scorecard row", () => {
    const s = sortIssues([{ id: "a", status: "solved" as const, rank: 1, votes: [] }, { id: "b", status: "open" as const, rank: 2, votes: ["x"] }, { id: "c", status: "open" as const, rank: 1, votes: [] }, { id: "d", status: "open" as const, rank: 0, votes: ["x", "y"] }]);
    expect(s.map((x) => x.id)).toEqual(["c", "b", "d", "a"]);
    expect(scorecardRow({ history: [5, 7], target: 6, direction: "up" }, 3).map((c) => c.status)).toEqual(["not_started", "off_track", "on_track"]);
  });
});
