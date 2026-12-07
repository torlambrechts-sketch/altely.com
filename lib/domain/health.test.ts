import { describe, expect, it } from "vitest";
import { focus, checkDiscipline, krChecks, krQuality, decisionClarity, warnings, warningScore, recallMatch, pulse, learningLoop, weakest, DEFAULT_LIMITS } from "./health";

const P = [{ id: "p1", name: "Win mid-market managed services" }, { id: "p2", name: "Security at the core" }, { id: "p3", name: "One European operating model" }, { id: "p4", name: "People who stay" }];

describe("health", () => {
  it("focus: team limits and orphans", () => {
    const f = focus({ pillars: 4, objectives: [...[...Array(7)].map(() => ({ unitId: "u2" as string | null, pillarId: "p1" as string | null })), { unitId: null, pillarId: null }], initiatives: [{ objectiveId: "o" }] }, DEFAULT_LIMITS);
    expect(f.over).toEqual([["u2", 7]]);
    expect(f.score).toBe(100 - 10 - (11 - 10)); // 1 of 9 orphaned = 11 %
  });
  it("check-in discipline and key result checks", () => {
    expect(checkDiscipline([{ unitId: "a", ownerId: "x", checkedIn: true }, { unitId: "a", ownerId: "y", checkedIn: false }]).score).toBe(50);
    const k = { id: "k", name: "Launch the portal", baseline: 0, target: 1, ownerId: "x", deadline: "2027-01-01", kind: null, leadId: null };
    expect(krChecks(k)).toMatchObject({ outcome: false, leadLag: false, target: true });
    expect(krQuality([{ ...k, name: "Revenue", kind: "lag", leadId: "k2" }, { ...k, name: "Pipeline", kind: "lead" }], (id) => id === "k2")).toMatchObject({ q: 100, pr: 100, score: 100 });
  });
  it("decision clarity and warnings", () => {
    const d = decisionClarity([{ id: "1", title: "A", status: "approved", ownerId: "x", due: null, created: "2026-11-01", decided: "2026-11-10" }, { id: "2", title: "B", status: "proposed", ownerId: null, due: null, created: "2026-11-01", decided: null }], [], "2026-12-06");
    expect([d.ownP, d.dueP, d.stale.length, d.score, d.cycle]).toEqual([50, 0, 1, 20, 9]);
    const W = warnings({ pillars: 4, teams: { u2: 7 }, unitName: () => "Sales", person: () => "Paul W.", L: DEFAULT_LIMITS, today: "2026-12-06",
      krs: [{ id: "k1", name: "German revenue", ownerId: "PW", status: "off_track", checkedIn: false, history: [], current: 2.9, baseline: 2.1, target: 4.2 }],
      kpis: [], initiatives: [{ id: "i1", name: "Germany 90-day plan", ownerId: "PW", status: "delayed", due: "2026-12-15" }], tasks: [], staleDecisions: [], actions: [] });
    expect(W.map((w) => [w.kind, w.sev])).toEqual([["noCkOff", "red"], ["iniDelayed", "red"], ["limTeam", "amber"]]);
    expect(warningScore(W)).toBe(100 - 16 - 3);
  });
  it("priority recall, learning loop, weakest", () => {
    expect(recallMatch("Security at the core", P)).toBe("p2");
    expect(recallMatch("Grow revenue", P)).toBeNull();
    const r = pulse([{ personId: "a", recall: ["Win mid-market", "Security at", "People who"], ratings: { los1: 4 }, rank: null }, { personId: "b", recall: ["AI"], ratings: { los1: 2 }, rank: null }], P, (id) => id === "a");
    expect([r.all, r.lead, r.others, r.line]).toEqual([50, 100, 0, 3]);
    expect(learningLoop([{ id: "i3", status: "completed", due: "2026-11-20" }, { id: "i9", status: "in_progress", due: "2027-01-01" }], () => false, "2026-12-06")).toEqual({ score: 0, finished: ["i3"] });
    expect(weakest({ focus: 90, check: 48, kr: 11, dec: 25, warn: 50, recall: 58, retro: 0 })).toBe("retro");
  });
});
