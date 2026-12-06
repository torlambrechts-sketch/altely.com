import { describe, it, expect } from "vitest";
import { initiativeHeat, taskHeat, worse, initiativeCell, taskCell, kpiCell, kpiChange, kpiAttainment, heatColumns, unitPeople, sortTasks, sortKpis, openByDefault, asOfDate, daysLate } from "./heatmap";

const TODAY = "2026-12-01";

describe("heat map: initiative status", () => {
  it("completed wins", () => expect(initiativeHeat({ status: "completed", start: null }, { status: "off_track", at: "2026-11-30" })).toBe("completed"));
  it("a check-in since it started that says off or at risk", () => {
    expect(initiativeHeat({ status: "in_progress", start: "2026-10-01" }, { status: "off_track", at: "2026-11-30" })).toBe("off_track");
    expect(initiativeHeat({ status: "in_progress", start: "2026-10-01" }, { status: "at_risk", at: "2026-11-30" })).toBe("at_risk");
  });
  it("ignores check-ins from before it started", () => expect(initiativeHeat({ status: "in_progress", start: "2026-12-01" }, { status: "off_track", at: "2026-11-01" })).toBe("on_track"));
  it("otherwise from its status", () => {
    expect(initiativeHeat({ status: "delayed", start: null }, null)).toBe("off_track");
    expect(initiativeHeat({ status: "under_review", start: null }, null)).toBe("at_risk");
    expect(initiativeHeat({ status: "not_started", start: null }, null)).toBe("not_started");
    expect(initiativeHeat({ status: "in_progress", start: null }, { status: "on_track", at: "2026-11-30" })).toBe("on_track");
  });
});

describe("heat map: task status", () => {
  it("done → completed, blocked → off track", () => {
    expect(taskHeat({ status: "done", due: "2026-11-01" }, TODAY)).toBe("completed");
    expect(taskHeat({ status: "blocked", due: null }, TODAY)).toBe("off_track");
  });
  it("past due and not done → late", () => expect(taskHeat({ status: "in_progress", due: "2026-11-26" }, TODAY)).toBe("late"));
  it("in progress or due within 14 days → on track", () => {
    expect(taskHeat({ status: "in_progress", due: null }, TODAY)).toBe("on_track");
    expect(taskHeat({ status: "to_do", due: "2026-12-15" }, TODAY)).toBe("on_track");
  });
  it("everything else → not started (including no due date)", () => {
    expect(taskHeat({ status: "to_do", due: "2026-12-16" }, TODAY)).toBe("not_started");
    expect(taskHeat({ status: "to_do", due: null }, TODAY)).toBe("not_started");
  });
  it("days late", () => expect(daysLate("2026-11-26", TODAY)).toBe(5));
});

describe("heat map: severity and sorting", () => {
  it("worse follows Completed · On track · Not started · At risk · Late · Off track", () => {
    expect(worse("on_track", "not_started")).toBe("not_started");
    expect(worse("late", "at_risk")).toBe("late");
    expect(worse("late", "off_track")).toBe("off_track");
  });
  it("tasks: late first, then by due date, none last", () => {
    const ts = [{ heat: "completed" as const, due: "2026-10-01" }, { heat: "on_track" as const, due: null }, { heat: "on_track" as const, due: "2026-12-05" }, { heat: "late" as const, due: "2026-11-20" }];
    expect(sortTasks(ts).map((t) => `${t.heat}:${t.due}`)).toEqual(["late:2026-11-20", "on_track:2026-12-05", "on_track:null", "completed:2026-10-01"]);
  });
  it("KPIs: off track, at risk, on track", () => expect(sortKpis([{ status: "on_track" }, { status: "off_track" }, { status: "at_risk" }] as const).map((k) => k.status)).toEqual(["off_track", "at_risk", "on_track"]));
  it("open by default unless on track or completed", () => expect(["off_track", "late", "at_risk", "not_started", "on_track", "completed"].map((s) => openByDefault(s as never))).toEqual([true, true, true, true, false, false]));
  it("as-of date", () => {
    expect(asOfDate({ asOf: TODAY })).toBe(TODAY);
    expect(asOfDate({}, new Date("2027-02-03T10:00:00Z"))).toBe("2027-02-03");
  });
});

describe("heat map: initiative × unit cell", () => {
  const P = new Set(["PW", "EB"]);
  const ini = (heat: never | string, ownerId = "PW") => ({ ownerId, heat: heat as never });
  it("1–2: no tasks and not the owner → no part", () => expect(initiativeCell(ini("on_track", "MO"), [{ ownerId: "SO", heat: "late", due: "2026-11-01" }], P)).toBeNull());
  it("3: any late task → Late, with n late", () => {
    const c = initiativeCell(ini("on_track", "MO"), [{ ownerId: "EB", heat: "late", due: "2026-11-01" }, { ownerId: "PW", heat: "on_track", due: "2026-12-05" }], P)!;
    expect(c).toEqual({ status: "late", tasks: 2, owner: false, note: { kind: "late", n: 1 } });
  });
  it("3: all done → Completed, all done", () => expect(initiativeCell(ini("on_track", "MO"), [{ ownerId: "EB", heat: "completed", due: null }], P)).toEqual({ status: "completed", tasks: 1, owner: false, note: { kind: "all_done" } }));
  it("3: some done, the rest not started → Not started, n done", () => expect(initiativeCell(ini("on_track", "MO"), [{ ownerId: "EB", heat: "completed", due: null }, { ownerId: "EB", heat: "not_started", due: null }], P)!.note).toEqual({ kind: "done", n: 1 }));
  it("3: next due date when nothing is late or done", () => expect(initiativeCell(ini("on_track", "MO"), [{ ownerId: "EB", heat: "not_started", due: "2026-12-20" }, { ownerId: "EB", heat: "on_track", due: "2026-12-10" }], P)).toEqual({ status: "on_track", tasks: 2, owner: false, note: { kind: "next", due: "2026-12-10" } }));
  it("4: the owner takes the worse of its tasks and the initiative", () => expect(initiativeCell(ini("off_track"), [{ ownerId: "EB", heat: "on_track", due: "2026-12-10" }], P)!.status).toBe("off_track"));
  it("4: a completed initiative makes the owner's cell Completed", () => expect(initiativeCell(ini("completed"), [{ ownerId: "EB", heat: "late", due: "2026-11-01" }], P)!.status).toBe("completed"));
  it("5: owner but no tasks → Owner, with the initiative's status", () => expect(initiativeCell(ini("off_track"), [], P)).toEqual({ status: "off_track", tasks: 0, owner: true, note: { kind: "own", status: "off_track" } }));
  it("task cell only where the owner is", () => {
    expect(taskCell({ ownerId: "PW", heat: "late" }, P)).toBe("late");
    expect(taskCell({ ownerId: "TL", heat: "late" }, P)).toBeNull();
  });
});

describe("heat map: KPIs", () => {
  it("cell only in the owner's unit, with % of target", () => {
    expect(kpiCell({ ownerId: "MO", value: 6.1, target: 6.5, direction: "up", band: 8 }, new Set(["MO"]))).toEqual({ status: "at_risk", value: 6.1, attainment: 94 });
    expect(kpiCell({ ownerId: "MO", value: 6.1, target: 6.5, direction: "up", band: 8 }, new Set(["SO"]))).toBeNull();
    expect(kpiAttainment({ value: 12, target: 10, direction: "down" })).toBe(83);
  });
  it("change: under 0.5 % of target is no change; direction decides good", () => {
    expect(kpiChange({ value: 100.4, previous: 100, target: 100, direction: "up" })).toEqual({ delta: 0, good: false });
    expect(kpiChange({ value: 6.1, previous: 6.0, target: 6.5, direction: "up" })).toEqual({ delta: 0.1, good: true });
    expect(kpiChange({ value: 9, previous: 10, target: 5, direction: "down" })).toEqual({ delta: -1, good: true });
    expect(kpiChange({ value: 11, previous: 10, target: 5, direction: "down" }).good).toBe(false);
  });
});

describe("heat map: columns and people", () => {
  const units = [
    { id: "g", type: "group" as const, parentId: null, leadId: "TL" },
    { id: "d1", type: "department" as const, parentId: "g", leadId: "MO" },
    { id: "d2", type: "department" as const, parentId: "g", leadId: "SO" },
    { id: "t1", type: "team" as const, parentId: "d1", leadId: "EB" },
    { id: "t2", type: "team" as const, parentId: "d2", leadId: "RA" },
  ];
  it("company scope → departments", () => {
    expect(heatColumns(units, null).map((u) => u.id)).toEqual(["d1", "d2"]);
    expect(heatColumns(units, units[0]!).map((u) => u.id)).toEqual(["d1", "d2"]);
  });
  it("department scope → its teams", () => expect(heatColumns(units, units[1]!).map((u) => u.id)).toEqual(["t1"]));
  it("team scope with no children → the team itself", () => expect(heatColumns(units, units[3]!).map((u) => u.id)).toEqual(["t1"]));
  it("people include members, lead and every unit below", () => {
    expect([...unitPeople(units, [{ unitId: "d1", personId: "PW" }, { unitId: "t1", personId: "HS" }], "d1")].sort()).toEqual(["EB", "HS", "MO", "PW"]);
  });
});
