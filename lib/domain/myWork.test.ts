import { describe, expect, it } from "vitest";
import { myGroups, sprintDay, sprintPoints, statusCounts, sprintHealth } from "./myWork";

describe("my work", () => {
  const T = (id: string, status: "to_do" | "done", due: string | null, focusOn: string | null = null, doneOn: string | null = null) => ({ id, status, due, focusOn, doneOn });
  it("groups open tasks once, focus first", () => {
    const g = myGroups([T("a", "to_do", "2026-12-01", "2026-12-06"), T("b", "to_do", "2026-12-01"), T("c", "to_do", "2026-12-08"), T("d", "to_do", "2027-01-08"), T("e", "to_do", null), T("f", "done", null, null, "2026-12-02"), T("g", "done", null, null, "2026-11-01")], "2026-12-06");
    expect(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((x) => x.id)]))).toEqual({ focus: ["a"], overdue: ["b"], week: ["c"], later: ["d"], none: ["e"], done: ["f"] });
  });
  it("counts sprint working days", () => {
    expect(sprintDay("2026-11-30", "2026-12-04", "2026-12-01")).toEqual({ i: 2, n: 5 });
    expect(sprintDay("2026-11-23", "2026-12-04", "2026-12-01")).toEqual({ i: 7, n: 10 });
    expect(sprintDay("2026-11-30", "2026-12-04", "2026-12-06")).toEqual({ i: 5, n: 5 });
  });
  it("adds sprint points and status counts", () => {
    expect(sprintPoints([{ status: "done", estimate: 2 }, { status: "to_do", estimate: 3 }, { status: "in_progress", estimate: null }])).toEqual({ done: 2, total: 5, pct: 40 });
    expect(statusCounts([{ status: "done" }, { status: "to_do" }, { status: "to_do" }]).filter((x) => x.n)).toEqual([{ status: "to_do", n: 2 }, { status: "done", n: 1 }]);
  });
});
describe("sprint health", () => {
  it("compares points done with the straight line", () => {
    expect(sprintHealth({ done: 10, total: 41 }, { i: 7, n: 10 })).toBe("off_track");
    expect(sprintHealth({ done: 3, total: 28 }, { i: 2, n: 10 })).toBe("on_track");
    expect(sprintHealth({ done: 20, total: 41 }, { i: 7, n: 10 })).toBe("at_risk");
  });
});
