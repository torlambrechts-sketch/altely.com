import "server-only";
import { getPlan } from "./strategy";
import { getAllFoundations } from "./department";
import { getUnits } from "./queries";
import { treeOrder } from "@/lib/domain/units";
import { strategyUnit } from "@/lib/domain/department";
import { average, rollupStatus } from "@/lib/domain/progress";
import type { Ctx } from "./context";
import type { TreeVM } from "@/components/betelos/tree/StrategyTree";

/** Strategy tree data for a branch (the whole org, or the selected unit's branch). */
export async function treeVM(ctx: Ctx, rootId: string): Promise<TreeVM> {
  const [plan, fs, units] = await Promise.all([getPlan(ctx), getAllFoundations(ctx), getUnits(ctx.org.id)]);
  const rows = treeOrder(units, rootId);
  const fOf = (id: string) => fs.find((f) => f.unitId === id);
  const objOf = (id: string) => plan.objectives.filter((o) => o.unitId === id);
  const unitRows = rows.map((u) => {
    const dept = strategyUnit(units, u.id);
    const f = u.type === "department" ? fOf(u.id) : null;
    const objs = u.type === "group" ? plan.objectives.filter((o) => !o.unitId) : u.type === "department" ? objOf(u.id) : [];
    const rolled = objs.map((o) => plan.roll.obj.get(o.id)!);
    return {
      id: u.id, name: u.name, type: u.type, depth: u.depth, parentId: u.parentId, lead: u.leadName ?? "", leadInitials: u.leadInitials ?? "", leadColor: u.leadColor ?? "", headcount: u.headcount,
      strategy: u.type === "group" ? { kind: "company" as const } : f ? { kind: "own" as const, status: f.status, version: f.version } : u.type === "department" ? { kind: "own" as const, status: "none" as const, version: 0 } : { kind: "inherits" as const, from: dept?.name ?? "" },
      coverage: plan.pillars.map((p) => (u.type === "group" ? true : !!(f ?? (dept ? fOf(dept.id) : null))?.parts.some((x) => x.pillarId === p.id && x.text.trim()))),
      objectives: objs.length, notLinked: objs.filter((o) => o.unitId && !o.supportsId && !o.runTheBusiness).length,
      progress: average(rolled.map((r) => r.progress)), status: rollupStatus(rolled.map((r) => r.status)),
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
    },
  };
}
