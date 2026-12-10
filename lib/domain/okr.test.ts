import { describe, it, expect } from "vitest";
import { weekOf, addWeeks, lastWeeks, isoWeek, progress, confidence, krState, health, confidenceSeries, dueFor, biggestMove, worst, formatValue, type Kr, type CheckIn } from "./okr";

const kr = (id: string, p: Partial<Kr> = {}): Kr => ({ id, objectiveId: "o", unitId: "u", title: id, ownerId: "p1", contributorIds: [], format: "count", startValue: 0, target: 10, ...p });
let n = 0;
const ci = (krId: string, week: string, value: number, status: CheckIn["status"]): CheckIn => ({ id: `c${n++}`, keyResultId: krId, authorId: "p1", week, value, status, note: "", createdAt: new Date(`${week}T12:00:00Z`) });

describe("weeks", () => {
  it("weekOf returns the Monday", () => {
    expect(weekOf(new Date("2026-12-09T10:00:00Z"))).toBe("2026-12-07"); // Wednesday
    expect(weekOf(new Date("2026-12-13T23:00:00Z"))).toBe("2026-12-07"); // Sunday
    expect(weekOf(new Date("2026-12-07T00:00:00Z"))).toBe("2026-12-07");
  });
  it("adds and lists weeks, and numbers them", () => {
    expect(addWeeks("2026-12-07", -1)).toBe("2026-11-30");
    expect(lastWeeks("2026-12-07", 3)).toEqual(["2026-11-23", "2026-11-30", "2026-12-07"]);
    expect(isoWeek("2026-12-07")).toBe(50);
  });
});

describe("progress and confidence", () => {
  it("progress is capped and works downwards", () => {
    expect(progress(kr("a"), 3)).toBe(30);
    expect(progress(kr("a"), 15)).toBe(100);
    expect(progress(kr("a", { startValue: 60, target: 30 }), 45)).toBe(50); // response time from 60 to 30 min
  });
  it("net confidence: (on − off) / all × 100", () => {
    expect(confidence(["on_track", "on_track", "at_risk", "off_track"])).toBe(25);
    expect(confidence(["off_track", "at_risk"])).toBe(-50);
    expect(confidence([null, null])).toBeNull();
  });
});

describe("state, health and series", () => {
  const krs = [kr("a"), kr("b"), kr("c", { ownerId: "p2" })];
  const cis = [ci("a", "2026-11-30", 2, "at_risk"), ci("a", "2026-12-07", 5, "on_track"), ci("b", "2026-11-30", 1, "off_track")];
  it("uses the latest check-in up to the week", () => {
    expect(krState(krs[0]!, cis, "2026-12-07")).toMatchObject({ status: "on_track", value: 5, progress: 50, checkedInThisWeek: true });
    expect(krState(krs[0]!, cis, "2026-11-30")).toMatchObject({ status: "at_risk", value: 2 });
    expect(krState(krs[1]!, cis, "2026-12-07")).toMatchObject({ status: "off_track", checkedInThisWeek: false });
  });
  it("health counts statuses; no check-in yet counts as none", () => {
    expect(health(krs, cis, "2026-12-07")).toEqual({ on: 1, risk: 0, off: 1, none: 1, total: 3 });
  });
  it("confidence per week", () => {
    expect(confidenceSeries(krs, cis, ["2026-11-30", "2026-12-07"]).map((x) => x.value)).toEqual([-50, 0]);
  });
  it("due: owned key results without a check-in this week", () => {
    expect(dueFor("p1", krs, cis, "2026-12-07").map((k) => k.id)).toEqual(["b"]);
    expect(dueFor("p2", krs, cis, "2026-12-07").map((k) => k.id)).toEqual(["c"]);
  });
  it("biggest move and worst key result", () => {
    expect(biggestMove(krs, cis, "2026-12-07")).toMatchObject({ kr: { id: "a" }, delta: 30 });
    expect(worst(krs, cis, "2026-12-07")?.id).toBe("b");
  });
});

describe("formatValue", () => {
  it("formats by kind", () => {
    expect(formatValue(1_200_000, "currency")).toBe("€1.2m");
    expect(formatValue(450_000, "currency")).toBe("€450k");
    expect(formatValue(46, "percent")).toBe("46%");
    expect(formatValue(38, "minutes")).toBe("38 min");
    expect(formatValue(3, "count")).toBe("3");
  });
});

import { confidenceTone, statusTone } from "./okr";
describe("tones", () => {
  it("maps confidence and status to colours", () => {
    expect([confidenceTone(null), confidenceTone(40), confidenceTone(0), confidenceTone(-1)]).toEqual(["ns", "on", "risk", "off"]);
    expect([statusTone("on_track"), statusTone("at_risk"), statusTone("off_track"), statusTone(null)]).toEqual(["on", "risk", "off", "ns"]);
  });
});

describe("Kanban columns", () => {
  it("puts key results without a check-in first, then by status", async () => {
    const { BOARD_COLUMNS, boardColumn } = await import("./okr");
    expect(BOARD_COLUMNS.map((c) => c.value)).toEqual(["none", "on_track", "at_risk", "off_track"]);
    expect(boardColumn(null)).toBe("none");
    expect(boardColumn("at_risk")).toBe("at_risk");
  });
});
