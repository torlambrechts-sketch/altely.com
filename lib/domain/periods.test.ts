import { describe, it, expect } from "vitest";
import { pickPeriod, evalWeek, isOpen, nextLabel, startNext, ungradedCount, type PeriodRow } from "./periods";

const q1: PeriodRow = { id: "q1", label: "Q1 FY27", startOn: "2026-07-06", weeks: 13, state: "closed" };
const q2: PeriodRow = { id: "q2", label: "Q2 FY27", startOn: "2026-10-05", weeks: 13, state: "current" };
const q3: PeriodRow = { id: "q3", label: "Q3 FY27", startOn: "2027-01-04", weeks: 13, state: "next" };

describe("periods", () => {
  it("picks the asked period, else the current one", () => {
    expect(pickPeriod([q1, q2, q3], "q1")?.id).toBe("q1");
    expect(pickPeriod([q1, q2, q3], "nope")?.id).toBe("q2");
    expect(pickPeriod([q1], null)?.id).toBe("q1");
    expect(pickPeriod([], null)).toBeNull();
  });
  it("judges a closed period at its last week", () => {
    expect(evalWeek(q1, "2026-12-07")).toBe("2026-09-28");
    expect(evalWeek(q2, "2026-12-07")).toBe("2026-12-07");
    expect(evalWeek(q3, "2026-12-07")).toBe("2027-01-04");
    expect(isOpen(q1)).toBe(false);
    expect(isOpen(q2)).toBe(true);
  });
  it("names the next quarter", () => {
    expect(nextLabel("Q2 FY27")).toBe("Q3 FY27");
    expect(nextLabel("Q4 FY27")).toBe("Q1 FY28");
    expect(nextLabel("Spring")).toBe("Spring (next)");
  });
  it("starts the next period: close current, promote next, add a new next", () => {
    expect(startNext([q1, q2, q3])).toEqual({ close: "q2", promote: "q3", create: [{ label: "Q4 FY27", startOn: "2027-04-05", weeks: 13, state: "next" }] });
    const s = startNext([q1, q2]);
    expect(s.close).toBe("q2");
    expect(s.create.map((c) => [c.label, c.state])).toEqual([["Q3 FY27", "current"], ["Q4 FY27", "next"]]);
  });
});

import { closingCandidate, annualCycle, startNext as startNext2, takesCheckIns as takes2 } from "./periods";
describe("closing and annual cycles (F1)", () => {
  const ps = [
    { id: "a", label: "Q1 FY27", startOn: "2026-06-29", weeks: 13, state: "closed" as const },
    { id: "b", label: "Q2 FY27", startOn: "2026-09-28", weeks: 13, state: "current" as const },
    { id: "c", label: "Q3 FY27", startOn: "2026-12-28", weeks: 13, state: "next" as const },
  ];
  it("moves the current quarter to closing, which takes no check-ins but closes with Start next", () => {
    expect(closingCandidate(ps)?.id).toBe("b");
    const closing = ps.map((p) => (p.id === "b" ? { ...p, state: "closing" as const } : p));
    expect(takes2(closing[1])).toBe(false);
    expect(startNext2(closing).close).toBe("b");
  });
  it("adds one annual cycle named after the fiscal year, ignored by Start next", () => {
    const y = annualCycle(ps)!;
    expect(y).toMatchObject({ label: "FY27", weeks: 52, annual: true });
    const withY = [...ps, { ...y, id: "y" }];
    expect(annualCycle(withY)).toBeNull();
    expect(startNext2(withY).close).toBe("b");
  });
});

describe("ungradedCount (AC13)", () => {
  it("counts live objectives without a decision", () => {
    expect(ungradedCount([{ decision: "done" }, { decision: null }, { decision: null, deletedAt: new Date() }])).toBe(1);
  });
});

describe("countdown and auto-Closing (F1)", () => {
  it("counts down per state and finds quarters past their end", async () => {
    const { countdown, dueToClose } = await import("./periods");
    // q2 ends 2027-01-04 (13 weeks after 2026-10-05).
    expect(countdown(q2, "2026-12-11")).toEqual({ key: "left", days: 24 });
    expect(countdown(q2, "2027-01-06")).toEqual({ key: "overdue", days: 2 });
    expect(countdown({ ...q2, state: "next" }, "2026-10-01")).toEqual({ key: "planning", days: 4 });
    expect(countdown({ ...q2, state: "closing" }, "2027-01-06")).toEqual({ key: "locks", days: 5 });
    expect(countdown({ ...q2, state: "closing" }, "2027-01-20")).toEqual({ key: "grading", days: 0 });
    expect(countdown(q1, "2026-12-11")).toBeNull();
    expect(dueToClose([q1, q2], "2026-12-11")).toEqual([]);
    expect(dueToClose([q1, q2], "2027-01-04")).toEqual(["q2"]);
  });
});

import { lookBackPeriod } from "./periods";
describe("planning session look-back (AC49)", () => {
  const p = (id: string, state: PeriodRow["state"], startOn: string, annual = false): PeriodRow => ({ id, label: id, startOn, weeks: 13, state, annual });
  it("looks back on the quarter being finished while the next one is planned", () => {
    expect(lookBackPeriod([p("q1", "closed", "2026-07-06"), p("q2", "current", "2026-10-05"), p("q3", "next", "2027-01-04")])?.id).toBe("q2");
  });
  it("uses a closing quarter, else the last closed one, and ignores annual cycles", () => {
    expect(lookBackPeriod([p("q1", "closed", "2026-07-06"), p("q2", "closing", "2026-10-05"), p("q3", "next", "2027-01-04")])?.id).toBe("q2");
    expect(lookBackPeriod([p("q0", "closed", "2026-04-06"), p("q1", "closed", "2026-07-06"), p("fy", "current", "2026-07-06", true), p("q3", "next", "2027-01-04")])?.id).toBe("q1");
    expect(lookBackPeriod([p("q3", "next", "2027-01-04")])).toBeNull();
  });
});

describe("teams not done grading (AC13 v18)", () => {
  it("counts objectives without a decision per team, most first", async () => {
    const { ungradedByTeam } = await import("./periods");
    const units = [{ id: "a", name: "Sales" }, { id: "b", name: "Finance" }];
    expect(ungradedByTeam([{ unitId: "a", decision: null }, { unitId: "b", decision: null }, { unitId: "b", decision: null }, { unitId: "a", decision: "done" }], units))
      .toEqual([{ name: "Finance", n: 2 }, { name: "Sales", n: 1 }]);
    expect(ungradedByTeam([{ unitId: "a", decision: "done" }], units)).toEqual([]);
  });
});
