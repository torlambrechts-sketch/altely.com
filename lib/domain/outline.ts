// Execution › Outline (P2): grouping and export of objectives with their key results.
import { objectiveTone } from "./timeline";
import { toCsv } from "./reports";

export const OUTLINE_GROUPS = ["none", "team", "owner", "status"] as const;
export type OutlineGroup = (typeof OUTLINE_GROUPS)[number];

type Obj = { id: string; title: string; unitId?: string | null; unitName?: string | null; owner?: { id: string; name: string } | null; krIds: string[] };
type Kr = { id: string; title: string; status: string | null; valueText: string; progress: number; owner?: { name: string } | null; lastCheckIn?: string | null };

const STATUS_ORDER = ["off", "risk", "on", "done", "ns"] as const;

/** Objectives in groups (key, label key or text, objectives), in a stable order: status worst first, others by name. */
export function groupObjectives<O extends Obj>(objs: O[], by: OutlineGroup, statusOf: (id: string) => string | null, noOwner: string): { key: string; label: string; objectives: O[] }[] {
  if (by === "none") return [{ key: "all", label: "", objectives: objs }];
  const keyOf = (o: O) => by === "team" ? o.unitId ?? "-" : by === "owner" ? o.owner?.id ?? "-" : objectiveTone(o.krIds.map(statusOf));
  const labelOf = (o: O) => by === "team" ? o.unitName ?? "—" : by === "owner" ? o.owner?.name ?? noOwner : `okr.tone.${keyOf(o)}`;
  const groups = new Map<string, { key: string; label: string; objectives: O[] }>();
  for (const o of objs) { const k = keyOf(o); if (!groups.has(k)) groups.set(k, { key: k, label: labelOf(o), objectives: [] }); groups.get(k)!.objectives.push(o); }
  const list = [...groups.values()];
  return by === "status" ? list.sort((a, b) => STATUS_ORDER.indexOf(a.key as never) - STATUS_ORDER.indexOf(b.key as never)) : list.sort((a, b) => a.label.localeCompare(b.label));
}

/** CSV of the shown objectives and their key results: one row each. */
export function outlineCsv(objs: Obj[], krs: Map<string, Kr>, head: string[]): string {
  return toCsv([head, ...objs.flatMap((o) => [
    ["Objective", o.title, o.unitName ?? "", o.owner?.name ?? "", "", "", "", ""],
    ...o.krIds.flatMap((id) => { const k = krs.get(id); return k ? [["Key result", k.title, o.unitName ?? "", k.owner?.name ?? "", k.valueText, `${k.progress}%`, k.status ?? "", k.lastCheckIn ?? ""]] : []; }),
  ])]);
}
