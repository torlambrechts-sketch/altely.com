import { describe, it, expect } from "vitest";
import { krProgress, rollupStatus, rollup } from "./progress";
import { countChanges, diffFields } from "./planVersion";

describe("progress (wave 2 acceptance, unit)", () => {
  it("KR baseline 45, current 62, target 80 → 49 %", () => {
    expect(krProgress({ baseline: 45, current: 62, target: 80, status: "on_track" })).toBe(49);
  });
  it("target equal to baseline gives 0 %; Completed gives 100 %", () => {
    expect(krProgress({ baseline: 10, current: 50, target: 10, status: "on_track" })).toBe(0);
    expect(krProgress({ baseline: 0, current: 1, target: 10, status: "completed" })).toBe(100);
  });
  it("clamps to 0–100 and works for decreasing targets", () => {
    expect(krProgress({ baseline: 0, current: 20, target: 10, status: "on_track" })).toBe(100);
    expect(krProgress({ baseline: 30, current: 20, target: 10, status: "on_track" })).toBe(50);
  });
  it("an objective with one Off track KR among On track ones is Off track", () => {
    expect(rollupStatus(["on_track", "off_track", "on_track"])).toBe("off_track");
    expect(rollupStatus(["on_track", "at_risk"])).toBe("at_risk");
    expect(rollupStatus(["completed", "completed"])).toBe("completed");
  });
  it("rolls progress up objective → pillar → plan", () => {
    const r = rollup({
      pillars: [{ id: "p", name: "P", sort: 0 }],
      objectives: [{ id: "o", pillarId: "p", unitId: null, supportsId: null, runTheBusiness: false }],
      keyResults: [
        { id: "a", objectiveId: "o", baseline: 0, current: 50, target: 100, status: "on_track" },
        { id: "b", objectiveId: "o", baseline: 0, current: 0, target: 100, status: "off_track" },
      ],
      initiatives: [],
    });
    expect(r.obj.get("o")).toEqual({ progress: 25, status: "off_track" });
    expect(r.plan.progress).toBe(25);
  });
});

describe("plan versions", () => {
  it("counts changed, added and removed rows", () => {
    const live = { objectives: [{ id: "1", name: "A" }, { id: "2", name: "B" }] };
    expect(countChanges(live, { objectives: [{ id: "1", name: "A*" }, { id: "3", name: "C" }] })).toBe(3);
    expect(countChanges(live, live)).toBe(0);
  });
  it("diffs fields", () => {
    expect(diffFields({ name: "A", x: 1 }, { name: "B", x: 1 })).toEqual([{ field: "name", before: "A", after: "B" }]);
  });
});

import { journey } from "./foundation";
describe("foundation journey", () => {
  it("derives base and summit years from the horizons", () => {
    const j = journey(
      [{ id: "a", name: "A", time: "Jan 2026 – Dec 2026", budget: "", focus: "", now: true }, { id: "b", name: "B", time: "Jul 2028 – Dec 2029", budget: "", focus: "", now: false }],
      [{ label: "x", base: 55, current: 63, target: 70, baseLabel: "", currentLabel: "", targetLabel: "" }],
    );
    expect([j.baseYear, j.summitYear, j.period, j.wayToAmbition]).toEqual([2025, 2029, "2026–2029", 53]);
  });
});

import { kpiStatus } from "./progress";
describe("kpi status", () => {
  it("on target, within band, outside band", () => {
    expect(kpiStatus({ value: 6.6, target: 6.5, direction: "up", band: 8 })).toBe("on_track");
    expect(kpiStatus({ value: 6.1, target: 6.5, direction: "up", band: 8 })).toBe("at_risk");
    expect(kpiStatus({ value: 11.4, target: 14, direction: "up", band: 10 })).toBe("off_track");
    expect(kpiStatus({ value: 4, target: 5, direction: "down", band: 0 })).toBe("on_track");
  });
});

import { calculatedInitiativeStatus, krQuality } from "./progress";
describe("initiative status and key result quality", () => {
  const now = new Date("2026-12-06");
  it("calculates initiative status from progress and time", () => {
    expect(calculatedInitiativeStatus({ progress: 100, start: null, due: null }, now)).toBe("completed");
    expect(calculatedInitiativeStatus({ progress: 0, start: "2027-01-01", due: "2027-03-01" }, now)).toBe("not_started");
    expect(calculatedInitiativeStatus({ progress: 10, start: "2026-10-15", due: "2026-12-15" }, now)).toBe("delayed");
    expect(calculatedInitiativeStatus({ progress: 60, start: "2026-10-15", due: "2027-01-15" }, now)).toBe("in_progress");
    expect(calculatedInitiativeStatus({ progress: 90, start: "2026-10-01", due: "2026-11-30" }, now)).toBe("delayed");
  });
  it("flags key result quality issues", () => {
    expect(krQuality({ ownerId: null, baseline: 5, target: 5, lastCheckIn: null }, now.getTime())).toEqual(["no_owner", "no_target", "stale"]);
    expect(krQuality({ ownerId: "p", baseline: 0, target: 5, lastCheckIn: now.getTime() - 86_400_000 }, now.getTime())).toEqual([]);
  });
});
