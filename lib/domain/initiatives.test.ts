import { describe, it, expect } from "vitest";
import { workDone, workNotMoving, capacityOf, capacityTone, canManageInitiative, workload } from "./initiatives";
import { sendBlockers } from "./approval";

describe("initiatives", () => {
  it("weights work done and flags work done without outcome", () => {
    expect(workDone([])).toBeNull();
    expect(workDone([{ status: "done", tasksOpen: 0, tasksDone: 0 }, { status: "in_progress", tasksOpen: 3, tasksDone: 1, weight: 3 }])).toBe(44);
    expect(workNotMoving(60, 20)).toBe(true);
    expect(workNotMoving(60, 30)).toBe(false);
    expect(workNotMoving(null, 0)).toBe(false);
  });
  it("computes capacity and its tone", () => {
    expect(capacityOf({ capacityHours: 0, headcount: 5 }, 13)).toBe(520);
    expect(capacityOf({ capacityHours: 300, headcount: 5 }, 13)).toBe(300);
    expect([capacityTone(80, 100), capacityTone(95, 100), capacityTone(120, 100), capacityTone(10, 0)]).toEqual(["on", "risk", "off", "ns"]);
  });
  it("permissions and workload", () => {
    const a = { isAdmin: false, leadOf: ["u1"], personId: "p1" } as never;
    expect(canManageInitiative(a, { unitId: "u2", ownerId: "p1" })).toBe(true);
    expect(canManageInitiative(a, { unitId: "u2", ownerId: "p2" })).toBe(false);
    expect(workload([{ ownerId: "a", status: "in_progress", plannedHours: 40, spentHours: 10, krs: 2 }, { ownerId: "b", status: "done", plannedHours: 99, spentHours: 0, krs: 1 }, { ownerId: "a", status: "not_started", plannedHours: 10, spentHours: 0, krs: 1 }]))
      .toEqual([{ personId: "a", initiatives: 2, krs: 3, hoursLeft: 40 }]);
  });
  it("blocks review when a key result has no linked work and the objective no priority (AC3)", () => {
    const krs = [{ startValue: 0, target: 5, linked: false }];
    expect(sendBlockers({ top: true, supportsKrId: null, pillarId: null, krs })).toEqual(["noWork"]);
    expect(sendBlockers({ top: true, supportsKrId: null, pillarId: "p", krs })).toEqual([]);
    expect(sendBlockers({ top: true, supportsKrId: null, krs: [{ startValue: 0, target: 5, linked: true }] })).toEqual([]);
  });
});
