import { describe, it, expect } from "vitest";
import { liveStatus, avgProgress, weekOf, addWeeks, lastWeeks, isoWeek, progress, confidence, krState, health, confidenceSeries, dueFor, biggestMove, worst, formatValue, type Kr, type CheckIn } from "./okr";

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

import { confidenceBand, confidenceDrop } from "./okr";
describe("check-in v2", () => {
  const c = (week: string, confidence: number | null, at = 0): CheckIn => ({ id: week + at, keyResultId: "k", authorId: null, week, value: 1, status: "on_track", note: "", createdAt: new Date(at), confidence });
  it("bands confidence", () => {
    expect([confidenceBand(9), confidenceBand(5), confidenceBand(4), confidenceBand(null)]).toEqual(["high", "medium", "low", null]);
  });
  it("flags a drop of 3+ points in the latest week only", () => {
    expect(confidenceDrop("k", [c("2026-11-30", 8), c("2026-12-07", 5)], "2026-12-07")).toBe(true);
    expect(confidenceDrop("k", [c("2026-11-30", 8), c("2026-12-07", 6)], "2026-12-07")).toBe(false);
    expect(confidenceDrop("k", [c("2026-11-30", 8), c("2026-12-07", 4)], "2026-12-14")).toBe(false);
    expect(confidenceDrop("k", [c("2026-11-30", 8), c("2026-12-07", null)], "2026-12-07")).toBe(false);
  });

});

describe("directions and weights", () => {
  it("scores stay-above and stay-below as all or nothing", () => {
    expect(progress({ startValue: 0, target: 99, direction: "above" }, 99.5)).toBe(100);
    expect(progress({ startValue: 0, target: 99, direction: "above" }, 98)).toBe(0);
    expect(progress({ startValue: 5, target: 2, direction: "below" }, 1.5)).toBe(100);
  });
  it("weights the objective's progress", () => {
    const a = kr("a", { target: 10, weight: 3 }), b = kr("b", { target: 10, weight: 1 });
    const cis = [ci("a", "2026-12-07", 10, "on_track"), ci("b", "2026-12-07", 0, "off_track")];
    expect(avgProgress([a, b], cis, "2026-12-07")).toBe(75);
  });
});

import { calcStatus, expectedPct } from "./okr";
describe("calculated status", () => {
  it("compares progress with the expected line", () => {
    expect(expectedPct(10, 13)).toBe(77);
    expect(calcStatus({ progress: 70, expected: 77 })).toBe("on_track");
    expect(calcStatus({ progress: 60, expected: 77 })).toBe("at_risk");
    expect(calcStatus({ progress: 47, expected: 77 })).toBe("off_track");
    expect(calcStatus({ progress: 80, expected: 77, confidence: 4 })).toBe("at_risk");
    expect(calcStatus({ progress: 80, expected: 77, confidence: 5 })).toBe("on_track");
    expect(calcStatus({ progress: 47, expected: 77, confidence: 2 })).toBe("off_track");
    expect(calcStatus({ progress: 100, expected: 100, confidence: 2 })).toBe("on_track");
  });
});

describe("liveStatus (AC7)", () => {
  it("turns an old check-in Off track once 30 points behind expected, but not a fresh or overridden one", () => {
    const o = { stored: "on_track" as const, progress: 20, expected: 50, fresh: false, overridden: false };
    expect(liveStatus(o)).toBe("off_track");
    expect(liveStatus({ ...o, fresh: true })).toBe("on_track");
    expect(liveStatus({ ...o, overridden: true })).toBe("on_track");
    expect(liveStatus({ ...o, progress: 40 })).toBe("on_track");
    // No check-in at all but far behind expected: Off track too (the spec's "Not started" is only for the first 2 weeks).
    expect(liveStatus({ ...o, stored: null })).toBe("off_track");
    expect(liveStatus({ ...o, stored: null, expected: 10 })).toBe(null);
  });
});

import { avgConfidence } from "./okr";
describe("avgConfidence (P1)", () => {
  const k = (id: string) => ({ id, objectiveId: "o", unitId: "u", title: id, ownerId: null, format: "count", startValue: 0, target: 10, direction: "up" }) as unknown as Kr;
  const c = (kr: string, week: string, confidence: number | null) => ({ id: kr + week, keyResultId: kr, authorId: null, week, value: 1, status: "on_track", note: "", createdAt: new Date(`${week}T10:00:00Z`), confidence }) as CheckIn;
  it("averages each key result's latest confidence up to the week", () => {
    const cis = [c("a", "2026-11-02", 6), c("a", "2026-11-09", 8), c("b", "2026-11-02", 5)];
    expect(avgConfidence([k("a"), k("b")], cis, "2026-11-09")).toBe(6.5);
    expect(avgConfidence([k("a"), k("b")], cis, "2026-11-02")).toBe(5.5);
    expect(avgConfidence([k("a")], [], "2026-11-09")).toBeNull();
  });
});

describe("objectiveSummary (P7)", () => {
  it("weights progress, averages expected and confidence, and takes the worst key result status (F7)", async () => {
    const { objectiveSummary } = await import("./okr");
    expect(objectiveSummary([])).toEqual({ progress: 0, expected: null, tone: "ns", confidence: null });
    expect(objectiveSummary([{ progress: 40, status: "on_track", expectedPct: 50, confidence: 7 }, { progress: 60, status: "on_track", expectedPct: 50, confidence: null }])).toEqual({ progress: 50, expected: 50, tone: "on", confidence: 7 });
    expect(objectiveSummary([{ progress: 100, weight: 3, status: "on_track" }, { progress: 0, weight: 1, status: "at_risk" }])).toMatchObject({ progress: 75, tone: "risk" });
    expect(objectiveSummary([{ progress: 90, status: "on_track" }, { progress: 10, status: "off_track" }]).tone).toBe("off");
    expect(objectiveSummary([{ progress: 0, status: null }]).tone).toBe("ns");
  });
});

describe("handOverError (F2)", () => {
  it("needs another person and a short note", async () => {
    const { handOverError } = await import("./okr");
    expect(handOverError({ ownerId: "a", toId: "a", note: "All yours" })).toBe("handover.err.same");
    expect(handOverError({ ownerId: "a", toId: "b", note: "ok" })).toBe("handover.err.note");
    expect(handOverError({ ownerId: "a", toId: "b", note: "The Hamburg deals are with you now" })).toBeNull();
  });
});

describe("ownerInUnit (F2)", () => {
  it("needs the owner in the unit or a unit under it; company objectives and no owner are free", async () => {
    const { ownerInUnit } = await import("./okr");
    const units = [{ id: "co", parentId: null }, { id: "sales", parentId: "co", leadId: "lead" }, { id: "nordics", parentId: "sales" }];
    const members = [{ unitId: "nordics", personId: "ana" }];
    expect(ownerInUnit("ana", "sales", units, members)).toBe(true);
    expect(ownerInUnit("lead", "sales", units, members)).toBe(true);
    expect(ownerInUnit("bob", "sales", units, members)).toBe(false);
    expect(ownerInUnit("bob", "co", units, members)).toBe(true);
    expect(ownerInUnit(null, "nordics", units, members)).toBe(true);
  });
});

import { kanbanBy, objectiveColumns } from "./okr";
describe("Kanban by team or owner (F2)", () => {
  const objs = [
    { unitId: "u2", unitName: "Sales", owner: { id: "p2", name: "Zoe" } },
    { unitId: "u1", unitName: "Finance", owner: null },
    { unitId: "u2", unitName: "Sales", owner: { id: "p1", name: "Anna" } },
  ];
  it("defaults to status", () => { expect(kanbanBy("x")).toBe("status"); expect(kanbanBy("owner")).toBe("owner"); });
  it("one column per team, by name", () => expect(objectiveColumns(objs, "team").map((c) => c.label)).toEqual(["Finance", "Sales"]));
  it("owners by name, no owner last", () => expect(objectiveColumns(objs, "owner").map((c) => c.value)).toEqual(["p1", "p2", "none"]));
});
