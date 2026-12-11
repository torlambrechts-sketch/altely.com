import { describe, expect, it } from "vitest";
import { reportSummary } from "./reports";
import { weekCompletion, checkInRate, rateTone, rollup, toCsv, meanRate, matchesReport } from "./reports";
import type { CheckIn, Kr } from "./okr";

const kr = (id: string): Kr => ({ id, objectiveId: "o", unitId: "u", title: id, ownerId: null, contributorIds: [], format: "count", startValue: 0, target: 10 });
const ci = (k: string, week: string, value: number, status: CheckIn["status"] = "on_track"): CheckIn => ({ id: k + week, keyResultId: k, authorId: null, week, value, status, note: "", createdAt: new Date(`${week}T10:00:00Z`) });
const krs = [kr("a"), kr("b")];
const cis = [ci("a", "2026-11-30", 5), ci("a", "2026-12-07", 6), ci("b", "2026-12-07", 2, "off_track")];

describe("reports", () => {
  it("counts team completion for the week (6 of 8)", () => {
    expect(weekCompletion(krs, cis, "2026-11-30")).toEqual({ done: 1, total: 2 });
    expect(weekCompletion(krs, cis, "2026-12-07")).toEqual({ done: 2, total: 2 });
  });
  it("measures the check-in rate per week and colours it", () => {
    expect(checkInRate(krs, cis, "2026-11-30")).toBe(50);
    expect(checkInRate(krs, cis, "2026-12-07")).toBe(100);
    expect(checkInRate([], cis, "2026-12-07")).toBeNull();
    expect([rateTone(90), rateTone(60), rateTone(10), rateTone(null)]).toEqual(["on", "risk", "off", "ns"]);
    expect(meanRate([50, null, 100])).toBe(75);
  });
  it("rolls up a group", () => {
    const r = rollup(krs, cis, "2026-12-07", ["2026-11-30", "2026-12-07"]);
    expect(r).toMatchObject({ krs: 2, progress: 40, onShare: 50, rate: 100, rates: [50, 100], avgRate: 75 });
  });
  it("writes safe CSV", () => {
    expect(toCsv([["Team", "Note"], ["Sales", 'Said "hi", then left'], ["=SUM(A1)", 3]])).toBe('Team,Note\r\nSales,"Said ""hi"", then left"\r\n\'=SUM(A1),3\r\n');
  });
});

describe("nudgeTargets (P4)", () => {
  it("picks people with key results still due, not me", async () => {
    const { nudgeTargets } = await import("./reports");
    expect(nudgeTargets([{ id: "a", due: 2 }, { id: "b", due: 0 }, { id: "me", due: 1 }], "me")).toEqual(["a"]);
  });
});

describe("report filters (F11)", () => {
  const k = { title: "German pipeline", objective: "Grow in DACH", ownerId: "mo", status: "at_risk", kind: "committed", pillarId: "p1" };
  it("keeps key results that match search, owner, priority, status and type", () => {
    expect(matchesReport(k, {})).toBe(true);
    expect(matchesReport(k, { q: "dach", owner: "mo", priority: "p1", status: "at_risk", type: "committed" })).toBe(true);
    expect(matchesReport(k, { owner: "x" })).toBe(false);
    expect(matchesReport(k, { type: "aspirational" })).toBe(false);
    expect(matchesReport({ ...k, pillarId: null, status: null }, { priority: "none", status: "none" })).toBe(true);
    expect(matchesReport(k, { q: "margin" })).toBe(false);
  });
});

import { annotationsFor, annotationError } from "./reports";
describe("annotations (F11)", () => {
  const units = [{ id: "g", parentId: null }, { id: "s", parentId: "g" }, { id: "t", parentId: "s" }, { id: "f", parentId: "g" }];
  const anns = [{ unitId: null, label: "all" }, { unitId: "s", label: "sales" }, { unitId: "f", label: "finance" }];
  it("shows org-wide and the unit's and its parents' events", () => expect(annotationsFor(anns, "t", units).map((a) => a.label)).toEqual(["all", "sales"]));
  it("needs a date and a label", () => {
    expect(annotationError({ on: "x", label: "Price change" })).toBe("annotate.err.date");
    expect(annotationError({ on: "2026-12-01", label: "" })).toBe("annotate.err.label");
    expect(annotationError({ on: "2026-12-01", label: "Price change" })).toBeNull();
  });
});

describe("report email summary (F11)", () => {
  it("joins the tile questions and answers", () => {
    expect(reportSummary([{ question: "Average progress", answer: "52%" }, { question: "On track", answer: "9 of 14 on track" }])).toBe("Average progress: 52% · On track: 9 of 14 on track");
  });
});
