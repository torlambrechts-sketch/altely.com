import { describe, it, expect } from "vitest";
import { needsYou, groupNeeds, inUnit, type NeedsInput } from "./labNeeds";

const d: NeedsInput = {
  today: "2026-12-08",
  units: [{ id: "u1", name: "Group", parentId: null }, { id: "u2", name: "Sales", parentId: "u1" }, { id: "u3", name: "Sales DE", parentId: "u2" }],
  objectives: [{ id: "o1", name: "Grow", unitId: null }, { id: "o2", name: "Partners", unitId: "u2" }, { id: "o3", name: "MDR renewal", unitId: "u3" }],
  krs: [
    { id: "k1", objectiveId: "o1", name: "Revenue", ownerId: "pw", status: "off_track", current: 2.9, target: 4.2, unitLabel: "€m", last: { at: "2026-11-21" } },
    { id: "k2", objectiveId: "o1", name: "Fresh", ownerId: "pw", status: "at_risk", current: 1, target: 2, unitLabel: "", last: { at: "2026-12-01" } },
    { id: "k4", objectiveId: "o1", name: "Fine", ownerId: "pw", status: "on_track", current: 1, target: 2, unitLabel: "", last: null },
    { id: "k3", objectiveId: "o1", name: "Done", ownerId: "pw", status: "completed", current: 2, target: 2, unitLabel: "", last: null },
  ],
  initiatives: [{ id: "i1", objectiveId: "o2", name: "Germany plan" }],
  tasks: [
    { id: "t1", initiativeId: "i1", name: "Shortlist", ownerId: "il", status: "to_do", due: "2026-12-04" },
    { id: "t2", initiativeId: "i1", name: "Pricing", ownerId: "jh", status: "in_progress", due: "2026-12-08" },
    { id: "t3", initiativeId: "i1", name: "Long-list", ownerId: null, status: "to_do", due: null },
    { id: "t4", initiativeId: "i1", name: "Finished", ownerId: "il", status: "done", due: "2026-12-01" },
    { id: "t5", initiativeId: "i1", name: "Later", ownerId: "il", status: "to_do", due: "2027-01-10" },
  ],
  links: [
    { id: "l1", fromId: "o2", toId: "o3", kind: "depends_on", note: "Partners cannot resell MDR", reviewOn: null },
    { id: "l2", fromId: "o2", toId: "o3", kind: "delivered_with", note: "", reviewOn: null },
    { id: "l3", fromId: "o2", toId: "o3", kind: "needs_input", note: "Later", reviewOn: "2027-01-12" },
  ],
};

describe("Needs you now", () => {
  const items = needsYou(d);
  it("finds overdue, due-today and unowned tasks, stale check-ins and open decisions", () => {
    expect(items.map((x) => x.key).sort()).toEqual(["checkin:k1", "decision:l1", "due_today:t2", "no_owner:t3", "overdue:t1"]);
    expect(items.find((x) => x.key === "checkin:k1")!.days).toBe(17);
    expect(items.find((x) => x.key === "decision:l1")!.unitId).toBe("u3");
  });
  it("groups by person, most blocking first, unassigned last", () => {
    const owner = (x: (typeof items)[number]) => (x.kind === "decision" ? "so" : x.personId);
    expect(groupNeeds(items, owner).map((g) => g.personId)).toEqual(["il", "so", "jh", "pw", null]);
  });
  it("a unit includes its teams", () => {
    expect(inUnit(d.units, "u3", "u2")).toBe(true);
    expect(inUnit(d.units, null, "u2")).toBe(false);
  });
});
