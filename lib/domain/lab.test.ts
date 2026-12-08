import { describe, it, expect } from "vitest";
import { addable, buildTree, buckets, horizonDue, horizonOf, search, type LabInput } from "./lab";

const d: LabInput = {
  rootId: "u1",
  pillars: [{ id: "p1", name: "Win mid-market", ownerId: "a" }],
  units: [{ id: "u1", name: "Group", parentId: null, leadId: "a" }, { id: "u2", name: "Sales", parentId: "u1", leadId: "b" }],
  objectives: [
    { id: "o1", name: "Grow DACH", ownerId: "a", unitId: null, pillarId: "p1", supportsId: null, due: "2027-03-31", status: "at_risk", progress: 40 },
    { id: "o2", name: "Partner channel", ownerId: "b", unitId: "u2", pillarId: "p1", supportsId: "o1", due: null, status: "off_track", progress: 20 },
  ],
  krs: [{ id: "k1", objectiveId: "o1", name: "Revenue", ownerId: "a", status: "at_risk", progress: 40, current: 2, target: 5, unitLabel: "€m" }],
  initiatives: [{ id: "i1", objectiveId: "o1", name: "Partner program", ownerId: "b", status: "on_track", raw: "in_progress", progress: 30, start: "2026-11-01", due: "2027-01-31" }],
  tasks: [{ id: "t1", initiativeId: "i1", name: "Sign partner", ownerId: "b", status: "to_do", due: "2026-12-10" }],
};
const opts = { start: "pillar" as const, unitId: "", krs: true, tasks: true, q: "" };

describe("Lab planner tree", () => {
  it("starting with tasks gives one flat list of the tasks in scope", () => {
    expect(buildTree(d, { ...opts, start: "task" }).map((n) => `${n.depth}:${n.kind}:${n.id}`)).toEqual(["0:task:t1"]);
  });
  it("with all units, shows every unit's objectives too, the company first", () => {
    const objs = (o: Partial<import("./lab").LabOptions>) => buildTree(d, { ...opts, ...o }).filter((n) => n.kind === "objective").map((n) => n.id);
    expect(objs({})).toEqual(["o1"]);
    expect(objs({ allUnits: true })).toEqual(["o1", "o2"]);
    expect(objs({ start: "objective", allUnits: true })).toEqual(["o1", "o2"]);
    // Teams follow their department, not the end of the list.
    const d2: LabInput = { ...d, units: [...d.units, { id: "u3", name: "Ops", parentId: "u1", leadId: null }, { id: "u4", name: "Sales team", parentId: "u2", leadId: null }],
      objectives: [...d.objectives, { ...d.objectives[1]!, id: "o3", unitId: "u3" }, { ...d.objectives[1]!, id: "o4", unitId: "u4" }] };
    expect(buildTree(d2, { ...opts, start: "objective", allUnits: true }).filter((n) => n.kind === "objective").map((n) => n.id)).toEqual(["o1", "o2", "o4", "o3"]);
  });
  it("starts from pillars with the company objectives, their key results, initiatives and tasks", () => {
    expect(buildTree(d, opts).map((n) => `${n.depth}:${n.kind}`)).toEqual(["0:pillar", "1:objective", "2:key_result", "2:initiative", "3:task"]);
  });
  it("starts from departments with each department's objectives, and rolls up their status", () => {
    const t = buildTree(d, { ...opts, start: "unit" });
    expect(t[0]).toMatchObject({ kind: "unit", id: "u2", status: "off_track" });
    expect(t[1]).toMatchObject({ kind: "objective", id: "o2" });
  });
  it("hides key results and tasks when switched off, but an initiative start always shows tasks", () => {
    expect(buildTree(d, { ...opts, krs: false, tasks: false }).map((n) => n.kind)).toEqual(["pillar", "objective", "initiative"]);
    expect(buildTree(d, { ...opts, start: "initiative", tasks: false }).map((n) => n.kind)).toEqual(["initiative", "task"]);
  });
  it("searches with ancestors and descendants kept", () => {
    expect(search(buildTree(d, opts), "partner").map((n) => n.kind)).toEqual(["pillar", "objective", "initiative", "task"]);
  });
  it("knows what can be added where", () => {
    expect(addable("pillar", null)).toEqual(["pillar"]);
    expect(addable("unit", null)).toEqual([]);
    expect(addable("objective", buildTree(d, { ...opts, start: "objective" })[0]!)).toEqual(["key_result", "initiative"]);
  });
  it("puts tasks into horizons and gives dropped tasks a date", () => {
    expect(horizonOf("2026-12-10", "2026-12-08")).toBe("week");
    expect(horizonOf("2027-02-01", "2026-12-08")).toBe("d90");
    expect(horizonOf("2027-05-01", "2026-12-08")).toBe("d180");
    expect(horizonOf(null, "2026-12-08")).toBe("later");
    expect(horizonDue("d90", "2026-12-08")).toBe("2027-01-22");
  });
});

describe("task planner columns", () => {
  const today = "2026-12-08"; // a Tuesday
  const tasks = [
    { due: "2026-12-03", raw: "to_do" }, { due: "2026-12-09", raw: "in_progress" }, { due: "2026-12-16", raw: "to_do" },
    { due: "2027-02-10", raw: "to_do" }, { due: "2027-09-01", raw: "to_do" }, { due: null, raw: "to_do" }, { due: "2026-12-01", raw: "done" },
  ];
  const where = (scale: Parameters<typeof buckets>[0]) => tasks.map((t) => buckets(scale, today).filter((b) => b.has(t)).map((b) => b.key).join("+"));
  it("every task lands in exactly one column, on every scale", () => {
    for (const sc of ["horizons", "weeks", "days30", "quarters", "status"] as const) for (const w of where(sc)) expect(w.split("+")).toHaveLength(1);
  });
  it("weeks run Monday to Sunday; quarters follow the calendar", () => {
    expect(where("weeks")).toEqual(["overdue", "thisWeek", "nextWeek", "later", "later", "nodate", "done"]);
    expect(buckets("weeks", today).find((b) => b.key === "thisWeek")!.to).toBe("2026-12-13");
    expect(where("quarters")).toEqual(["overdue", "thisQuarter", "thisQuarter", "nextQuarter", "later", "nodate", "done"]);
    expect(where("horizons")).toEqual(["overdue", "week", "d90", "d90", "later", "nodate", "done"]);
    expect(where("status")).toEqual(["to_do", "in_progress", "to_do", "to_do", "to_do", "to_do", "done"]);
  });
  it("dropping into a range sets the due date to its last day", () => {
    expect(buckets("quarters", today).find((b) => b.key === "nextQuarter")!.drop).toEqual({ due: "2027-03-31", status: "to_do" });
    expect(buckets("horizons", today).find((b) => b.key === "overdue")!.drop).toBeNull();
  });
});
