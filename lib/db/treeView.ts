import "server-only";
import { getPlan } from "./strategy";
import { getAllFoundations } from "./department";
import { getUnits, getMembers } from "./queries";
import { treeOrder, descendantIds } from "@/lib/domain/units";
import { strategyUnit } from "@/lib/domain/department";
import { average, rollupStatus } from "@/lib/domain/progress";
import type { Ctx } from "./context";
import type { TreeVM } from "@/components/betelos/tree/StrategyTree";

/** Strategy tree data for a branch (the whole org, or the selected unit's branch). */
export async function treeVM(ctx: Ctx, rootId: string): Promise<TreeVM> {
  const [plan, fs, units] = await Promise.all([getPlan(ctx), getAllFoundations(ctx), getUnits(ctx.org.id)]);
  const mem = await getMembers(ctx.org.id, units.map((u) => u.id));
  // People of a unit and its sub-units (prototype unitPeople); a unit's key results are the ones its people own (prototype stM).
  const peopleOf = (id: string) => { const ids = new Set(descendantIds(units, id)); return new Set(mem.filter((m) => ids.has(m.unitId)).map((m) => m.personId)); };
  const pillarOfKr = (k: (typeof plan.keyResults)[number]) => plan.objectives.find((o) => o.id === k.objectiveId)?.pillarId ?? null;
  const rows = treeOrder(units, rootId);
  const fOf = (id: string) => fs.find((f) => f.unitId === id);
  const objOf = (id: string) => plan.objectives.filter((o) => o.unitId === id);
  const unitRows = rows.map((u) => {
    const dept = strategyUnit(units, u.id);
    const f = u.type === "department" ? fOf(u.id) : null;
    const ppl = peopleOf(u.id);
    const root = u.type === "group";
    const krs = root ? plan.keyResults : plan.keyResults.filter((k) => k.ownerId && ppl.has(k.ownerId));
    const kp = krs.map((k) => plan.roll.kr.get(k.id) ?? 0);
    const deptObjs = u.type === "department" ? objOf(u.id).filter((o) => !o.runTheBusiness) : [];
    const krPillars = new Set(krs.map(pillarOfKr));
    return {
      id: u.id, name: u.name, type: u.type, depth: u.depth, parentId: u.parentId, lead: u.leadName ?? "", leadInitials: u.leadInitials ?? "", leadColor: u.leadColor ?? "", headcount: u.headcount, people: ppl.size,
      strategy: root ? { kind: "company" as const } : f ? { kind: "own" as const, status: f.status, version: f.version } : u.type === "department" ? { kind: "own" as const, status: "none" as const, version: 0 } : { kind: "inherits" as const, from: dept?.name ?? "" },
      coverage: plan.pillars.map((p) => (root ? true : u.type === "department" ? !!f?.parts.some((x) => x.pillarId === p.id && x.text.trim()) : krPillars.has(p.id))),
      objectives: root ? plan.objectives.filter((o) => !o.unitId).length : u.type === "department" ? deptObjs.length : new Set(krs.map((k) => k.objectiveId)).size,
      notLinked: deptObjs.filter((o) => !o.supportsId).length,
      progress: average(kp), status: krs.length ? rollupStatus(krs.map((k) => k.status)) : null,
      parts: Object.fromEntries(plan.pillars.map((p) => [p.id, (f?.parts.find((x) => x.pillarId === p.id)?.text ?? "")])),
    };
  });
  const depts = units.filter((u) => u.type === "department");
  const deptObjs = plan.objectives.filter((o) => o.unitId);
  return {
    units: unitRows,
    pillars: plan.pillars.map((p) => ({ id: p.id, name: p.name })),
    cascade: plan.pillars.map((p) => ({
      id: p.id, name: p.name,
      objectives: plan.objectives.filter((o) => !o.unitId && o.pillarId === p.id).map((o) => ({
        id: o.id, name: o.name, status: plan.roll.obj.get(o.id)!.status,
        departments: deptObjs.filter((d) => d.supportsId === o.id).map((d) => ({ id: d.id, name: d.name, unit: units.find((u) => u.id === d.unitId)?.name ?? "", status: plan.roll.obj.get(d.id)!.status })),
      })),
    })),
    unlinked: deptObjs.filter((o) => !o.supportsId && !o.runTheBusiness).map((o) => ({ id: o.id, name: o.name, unit: units.find((u) => u.id === o.unitId)?.name ?? "" })),
    tiles: {
      units: rows.length,
      approved: depts.filter((d) => fOf(d.id)?.status === "approved").length, departments: depts.length,
      coverage: Math.round((depts.reduce((s, d) => s + plan.pillars.filter((p) => fOf(d.id)?.parts.some((x) => x.pillarId === p.id && x.text.trim())).length, 0) / Math.max(1, depts.length * plan.pillars.length)) * 100),
      notLinked: deptObjs.filter((o) => !o.supportsId && !o.runTheBusiness).length,
      byType: Object.fromEntries(["department", "team", "company"].map((ty) => [ty, rows.filter((u) => u.type === ty).length])),
      pending: depts.filter((d) => fOf(d.id)?.status !== "approved").map((d) => ({ name: d.name, status: fOf(d.id)?.status ?? "none" })),
      parts: { written: depts.reduce((s, d) => s + plan.pillars.filter((p) => fOf(d.id)?.parts.some((x) => x.pillarId === p.id && x.text.trim())).length, 0), total: depts.length * plan.pillars.length },
      notLinkedUnits: [...new Set(deptObjs.filter((o) => !o.supportsId && !o.runTheBusiness).map((o) => units.find((u) => u.id === o.unitId)?.name ?? ""))],
    },
  };
}
