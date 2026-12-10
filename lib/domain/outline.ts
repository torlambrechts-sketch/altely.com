// Execution › Outline (P2): grouping and export of objectives with their key results.
import { objectiveTone } from "./timeline";
import { toCsv } from "./reports";

export const OUTLINE_GROUPS = ["none", "pillar", "team", "owner", "status"] as const;
export type OutlineGroup = (typeof OUTLINE_GROUPS)[number];

type Obj = { id: string; title: string; unitId?: string | null; unitName?: string | null; owner?: { id: string; name: string } | null; krIds: string[] };
type Kr = { id: string; title: string; status: string | null; valueText: string; progress: number; owner?: { name: string } | null; lastCheckIn?: string | null };

const STATUS_ORDER = ["off", "risk", "on", "done", "ns"] as const;

/**
 * Objectives in groups (key, label key or text, objectives), in a stable order: status worst first, strategic priority in pillar order
 * (objectives under no pillar last), others by name. `pillarOf` gives an objective's pillar (key, title, order).
 */
export function groupObjectives<O extends Obj>(objs: O[], by: OutlineGroup, statusOf: (id: string) => string | null, noOwner: string,
  pillarOf: (id: string) => { key: string; label: string; order: number } | null = () => null, noPillar = ""): { key: string; label: string; objectives: O[] }[] {
  if (by === "none") return [{ key: "all", label: "", objectives: objs }];
  const keyOf = (o: O) => by === "pillar" ? pillarOf(o.id)?.key ?? "-" : by === "team" ? o.unitId ?? "-" : by === "owner" ? o.owner?.id ?? "-" : objectiveTone(o.krIds.map(statusOf));
  const labelOf = (o: O) => by === "pillar" ? pillarOf(o.id)?.label ?? noPillar : by === "team" ? o.unitName ?? "—" : by === "owner" ? o.owner?.name ?? noOwner : `okr.tone.${keyOf(o)}`;
  const groups = new Map<string, { key: string; label: string; objectives: O[] }>();
  for (const o of objs) { const k = keyOf(o); if (!groups.has(k)) groups.set(k, { key: k, label: labelOf(o), objectives: [] }); groups.get(k)!.objectives.push(o); }
  const list = [...groups.values()];
  if (by === "pillar") { const ord = (g: { objectives: O[] }) => pillarOf(g.objectives[0]!.id)?.order ?? Infinity; return list.sort((a, b) => ord(a) - ord(b)); }
  return by === "status" ? list.sort((a, b) => STATUS_ORDER.indexOf(a.key as never) - STATUS_ORDER.indexOf(b.key as never)) : list.sort((a, b) => a.label.localeCompare(b.label));
}

/** CSV of the shown objectives and their key results: one row each. */
export function outlineCsv(objs: Obj[], krs: Map<string, Kr>, head: string[]): string {
  return toCsv([head, ...objs.flatMap((o) => [
    ["Objective", o.title, o.unitName ?? "", o.owner?.name ?? "", "", "", "", ""],
    ...o.krIds.flatMap((id) => { const k = krs.get(id); return k ? [["Key result", k.title, o.unitName ?? "", k.owner?.name ?? "", k.valueText, `${k.progress}%`, k.status ?? "", k.lastCheckIn ?? ""]] : []; }),
  ])]);
}

/** Cards view sort (P2): status (worst first), progress (lowest first), due date (soonest first, none last) or owner (by name). */
export function cardOrder<O extends Obj & { progress?: number; dueOn?: string | null }>(by: "status" | "progress" | "due" | "owner", tone: (o: O) => string) {
  return (a: O, b: O) => by === "status" ? STATUS_ORDER.indexOf(tone(a) as never) - STATUS_ORDER.indexOf(tone(b) as never)
    : by === "progress" ? (a.progress ?? 0) - (b.progress ?? 0)
    : by === "due" ? (a.dueOn ?? "9999-12-31") < (b.dueOn ?? "9999-12-31") ? -1 : (a.dueOn ?? "9999-12-31") > (b.dueOn ?? "9999-12-31") ? 1 : 0
    : !a.owner ? (b.owner ? 1 : 0) : !b.owner ? -1 : a.owner.name.localeCompare(b.owner.name);
}
