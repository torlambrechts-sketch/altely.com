import { describe, expect, it } from "vitest";
import { scopeData, homeOverview, weekTasks, taskGroups, movedText, greetingKey, type HKr, type HIni, type HTask } from "./homeDash";

const kr = (id: string, o: Partial<HKr> = {}): HKr => ({ id, name: id, objectiveId: "o1", ownerId: "PW", status: "on_track", progress: 50, checkedIn: true, ...o });
const ini = (id: string, o: Partial<HIni> = {}): HIni => ({ id, name: id, objectiveId: "o1", keyResultId: "k1", ownerId: "PW", status: "in_progress", progress: 40, due: "2027-01-31", ...o });
const task = (id: string, o: Partial<HTask> = {}): HTask => ({ id, name: id, ownerId: "TL", initiativeId: null, workspaceId: null, sprintId: null, done: false, due: null, ...o });

describe("home dashboards", () => {
  it("scopes a person to what they own and what their tasks link to", () => {
    const s = scopeData(["TL"], { krs: [kr("k1", { status: "off_track" }), kr("k2")], inis: [ini("i1", { status: "delayed" }), ini("i2", { keyResultId: "k2" })], kpis: [], tasks: [task("t1", { initiativeId: "i1" })], decisions: [{ id: "d1", title: "x", proposedBy: "IL", voters: ["TL"] }, { id: "d2", title: "y", proposedBy: "IL", voters: [] }], actions: [] });
    expect(s.krs.map((k) => k.id)).toEqual(["k1"]);
    expect(s.inis.map((i) => i.id)).toEqual(["i1"]);
    expect(s.decisions.map((d) => d.id)).toEqual(["d1"]);
  });

  it("works out risk, effort, change and drivers from status and links", () => {
    const s = scopeData(["TL"], { krs: [kr("k1", { status: "off_track", progress: 38, checkedIn: false })], inis: [ini("i1", { status: "delayed", progress: 45 })], kpis: [], tasks: [task("t1", { initiativeId: "i1", due: "2026-12-01" })], decisions: [{ id: "d1", title: "Budget", proposedBy: "TL", voters: [] }], actions: [] });
    const o = homeOverview(s, "2026-12-06", { scoped: true });
    expect(o.stats.map((x) => x.value)).toEqual(["1", "38 %", "0 / 1", "1", "1", "—"]);
    expect(o.atRisk.map((r) => r.title)).toEqual(["k1", "i1"]);
    expect(o.effort[0]).toMatchObject({ title: "i1", meta: { key: "hd.delayedFor" } });
    expect(o.change.map((r) => r.titleKey)).toEqual(["hd.reset", "hd.decide", "hd.getCheckIn"]);
    expect(o.attention).toBe(1);
  });

  it("lists this week's tasks and groups the rest", () => {
    const ts = [{ id: "a", done: false, due: "2026-12-03" }, { id: "b", done: true, due: "2026-11-20" }, { id: "c", done: false, due: "2026-12-20" }, { id: "d", done: true, due: "2026-12-02" }];
    expect(weekTasks(ts, "2026-12-03").map((t) => t.id)).toEqual(["a", "d"]);
    const g = taskGroups(ts, "2026-12-06");
    expect([g.overdue, g.week, g.later, g.done].map((x) => x.map((t) => t.id))).toEqual([["a"], [], ["c"], ["b", "d"]]);
  });

  it("describes changes and greets by the hour", () => {
    const base = { entityType: "key_result", kind: "edited", name: "German revenue", unit: "€m", person: () => "Paul W." };
    expect(movedText({ ...base, field: "target", before: 4.5, after: 4.2 })).toEqual({ key: "hd.ev.target", vars: { name: "German revenue", from: "4.5 €m", to: "4.2 €m" } });
    expect(movedText({ ...base, entityType: "initiative", field: "status", before: "in_progress", after: "delayed" }).statusKey).toBe("iniStatus.delayed");
    expect(movedText({ ...base, field: "ownerId", before: null, after: "PW" }).vars.who).toBe("Paul W.");
    expect([greetingKey(8), greetingKey(13), greetingKey(20)]).toEqual(["hd.morning", "hd.afternoon", "hd.evening"]);
  });
});
