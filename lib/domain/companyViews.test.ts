import { describe, it, expect } from "vitest";
import { pickView, levelsFromLink, displayOf, DISPLAY_DEFAULT, closedDepth, holds, columnChain, against, weekBrief, mapTone, lastChange, pathOf } from "./companyViews";

const t = (k: string, v?: Record<string, number>) => `${k}:${v?.n ?? ""}`;

describe("company views (F22)", () => {
  it("AC94: opens Overview first, then the last view; the link wins", () => {
    expect(pickView(undefined, undefined)).toBe("overview");
    expect(pickView(undefined, "map")).toBe("map");
    expect(pickView("columns", "map")).toBe("columns");
    expect(pickView("nope", "also-nope")).toBe("overview");
  });
  it("reads Show levels from the link in level order", () => {
    expect(levelsFromLink("tasks,objectives")).toEqual(["objectives", "tasks"]);
    expect(levelsFromLink("x")).toBeNull();
    expect(levelsFromLink(undefined)).toBeNull();
  });
  it("AC97: Display falls back field by field; the link beats the saved choice", () => {
    expect(displayOf(undefined)).toEqual(DISPLAY_DEFAULT);
    expect(displayOf({ group: "team", sort: "bad" })).toEqual({ ...DISPLAY_DEFAULT, group: "team" });
    expect(displayOf({ group: "team" }, { group: "owner", fields: "status,help", expand: "krs" })).toEqual({ ...DISPLAY_DEFAULT, group: "owner", fields: ["status", "help"], open: "krs" });
  });
  it("Open levels closes the chosen level only when it is shown", () => {
    expect(closedDepth("all", ["objectives", "krs"])).toBeNull();
    expect(closedDepth("objectives", ["objectives", "krs"])).toBe("objectives");
    expect(closedDepth("krs", ["objectives"])).toBeNull();
  });
  it("AC96: says what a closed row holds", () => {
    expect(holds({ initiatives: 2, tasks: 7 }, t)).toBe("holds.initiativesN:2 · holds.tasksN:7");
    expect(holds({ krs: 1 }, t)).toBe("holds.krs1:1");
    expect(holds({}, t)).toBe("");
  });
  it("AC99: the chain follows the start and skips unticked levels", () => {
    expect(columnChain("pillar", ["objectives", "krs", "initiatives", "tasks"])).toEqual(["pillar", "objective", "kr", "initiative", "task"]);
    expect(columnChain("objective", ["objectives", "initiatives"])).toEqual(["objective", "initiative"]);
    expect(columnChain("kr", ["objectives"])).toEqual(["kr"]);
    expect(columnChain("owner", ["krs", "tasks"])).toEqual(["owner", "kr", "task"]);
    expect(pathOf("a.b")).toEqual(["a", "b"]);
    expect(pathOf(null)).toEqual([]);
  });
  it("AC95: points against expected", () => {
    expect(against(59, 77)).toBe(-18);
    expect(against(59, null)).toBeNull();
  });
  it("Brief: split, the furthest behind, drops and check-ins due", () => {
    const b = weekBrief([
      { title: "A", status: "on_track", progress: 80, expectedPct: 77, checkedInThisWeek: true },
      { title: "B", status: "off_track", progress: 50, expectedPct: 77, checkedInThisWeek: false, confidenceDrop: true },
    ]);
    expect(b.map((x) => x.key)).toEqual(["brief.split", "brief.behind", "brief.drop1", "brief.due"]);
    expect(b[1]!.vars).toEqual({ title: "B", n: 27 });
  });
  it("AC101: colour by status or confidence; change since last week", () => {
    expect(mapTone("status", "risk", 9)).toBe("risk");
    expect(mapTone("confidence", "risk", 9)).toBe("on");
    expect(mapTone("confidence", "on", 4)).toBe("off");
    expect(mapTone("confidence", "on", null)).toBe("ns");
    expect(lastChange([5, null, 6.5, 6])).toBe(-0.5);
    expect(lastChange([5])).toBeNull();
  });
});
