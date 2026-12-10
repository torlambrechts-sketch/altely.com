import { describe, it, expect } from "vitest";
import { groupObjectives, outlineCsv, cardOrder } from "./outline";

const objs = [
  { id: "a", title: "A", unitId: "u2", unitName: "Sales", owner: { id: "p1", name: "Marta" }, krIds: ["k1"] },
  { id: "b", title: "B", unitId: "u1", unitName: "Group", owner: null, krIds: ["k2"] },
];
const status: Record<string, string> = { k1: "on_track", k2: "off_track" };

describe("Outline grouping and export (P2)", () => {
  it("groups by team, owner and status", () => {
    expect(groupObjectives(objs, "team", (k) => status[k] ?? null, "No owner").map((g) => g.label)).toEqual(["Group", "Sales"]);
    expect(groupObjectives(objs, "owner", (k) => status[k] ?? null, "No owner").map((g) => g.label)).toEqual(["Marta", "No owner"]);
    expect(groupObjectives(objs, "status", (k) => status[k] ?? null, "No owner").map((g) => g.key)).toEqual(["off", "on"]);
    expect(groupObjectives(objs, "none", () => null, "").length).toBe(1);
  });
  it("groups by strategic priority in pillar order, objectives under no pillar last (AC40)", () => {
    const pillars: Record<string, { key: string; label: string; order: number }> = { b: { key: "p1", label: "Grow DACH", order: 0 } };
    const g = groupObjectives([...objs, { ...objs[0]!, id: "c", krIds: [] }], "pillar", () => null, "", (id) => pillars[id] ?? null, "No priority");
    expect(g.map((x) => [x.label, x.objectives.length])).toEqual([["Grow DACH", 1], ["No priority", 2]]);
  });
  it("exports one row per objective and key result", () => {
    const csv = outlineCsv(objs, new Map([["k1", { id: "k1", title: "Revenue, DE", status: "on_track", valueText: "€1m", progress: 50 }]]), ["Type", "Title", "Team", "Owner", "Value", "Progress", "Status", "Last check-in"]);
    expect(csv.split("\r\n")[2]).toBe('Key result,"Revenue, DE",Sales,,€1m,50%,on_track,');
    expect(csv.split("\r\n").length).toBe(5);
  });
});

describe("Cards sort (P2)", () => {
  const os = [{ ...objs[0]!, progress: 80, dueOn: "2027-02-01" }, { ...objs[1]!, progress: 20, dueOn: null }];
  it("sorts by progress, due date, owner and status", () => {
    expect([...os].sort(cardOrder("progress", () => "on")).map((o) => o.id)).toEqual(["b", "a"]);
    expect([...os].sort(cardOrder("due", () => "on")).map((o) => o.id)).toEqual(["a", "b"]);
    expect([...os].sort(cardOrder("owner", () => "on")).map((o) => o.id)).toEqual(["a", "b"]);
    expect([...os].sort(cardOrder("status", (o) => (o.id === "b" ? "off" : "on"))).map((o) => o.id)).toEqual(["b", "a"]);
  });
});
