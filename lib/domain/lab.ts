// Lab › Planner: one tree of the whole strategy, built the way the viewer chose to start (pillar, unit, objective or initiative).
// Pure functions: the client view renders it as columns, outline, list, kanban, timeline or map.
import type { Status } from "./enums";
import { taskTone } from "./progress";

export const LAB_VIEWS = ["heatmap", "columns", "outline", "kanban", "timeline", "map"] as const;
export type LabView = (typeof LAB_VIEWS)[number];
export const LAB_STARTS = ["pillar", "unit", "objective", "initiative", "task"] as const;
export type LabStart = (typeof LAB_STARTS)[number];
export type LabKind = "pillar" | "unit" | "objective" | "key_result" | "initiative" | "task";

export type LabInput = {
  pillars: { id: string; name: string; ownerId?: string | null; status?: Status; progress?: number }[];
  units: { id: string; name: string; parentId: string | null; leadId: string | null }[];
  rootId: string;
  objectives: { id: string; name: string; ownerId: string | null; unitId: string | null; pillarId: string | null; supportsId: string | null; due: string | null; status: Status; progress: number }[];
  krs: { id: string; objectiveId: string; name: string; ownerId: string | null; status: Status; progress: number; current: number; target: number; unitLabel: string }[];
  initiatives: { id: string; objectiveId: string; name: string; ownerId: string | null; status: Status; raw: string; progress: number; start: string | null; due: string | null }[];
  tasks: { id: string; initiativeId: string; name: string; ownerId: string | null; status: "to_do" | "in_progress" | "in_review" | "blocked" | "done"; due: string | null }[];
};

export type LabNode = {
  key: string; kind: LabKind; id: string; name: string; parent: string | null; depth: number;
  ownerId: string | null; status: Status; progress: number | null; start: string | null; due: string | null;
  unitId: string | null; raw?: string; pillarId?: string | null;
};

export type LabOptions = { start: LabStart; unitId: string; krs: boolean; tasks: boolean; q: string;
  /** Show every unit's strategy at once (company first, then the units in org order) instead of one unit. */
  allUnits?: boolean };

/** The tree in display order (depth-first). Unit "" means the company strategy (or, starting from units, every department). */
export function buildTree(d: LabInput, o: LabOptions): LabNode[] {
  const out: LabNode[] = [];
  const add = (n: Omit<LabNode, "depth">, depth: number) => { out.push({ ...n, depth }); return n.key; };
  const inScope = (x: LabInput["objectives"][number]) => (o.allUnits ? true : o.unitId ? x.unitId === o.unitId : !x.unitId);
  // With all units, objectives are grouped by unit: the company first, then the units in the order they are listed.
  // Org-chart order: each department followed by its own teams and countries.
  const order: string[] = [];
  const walk = (p: string) => d.units.filter((x) => x.parentId === p).forEach((x) => { order.push(x.id); walk(x.id); });
  walk(d.rootId);
  const rank = (u: string | null) => (u ? order.indexOf(u) + 1 || d.units.length + 1 : 0);
  const byUnit = <T extends { unitId: string | null }>(xs: T[]) => (o.allUnits ? [...xs].sort((a, b) => rank(a.unitId) - rank(b.unitId)) : xs);
  const below = (obj: LabInput["objectives"][number], parent: string | null, depth: number) => {
    const k = add({ key: `objective:${obj.id}`, kind: "objective", id: obj.id, name: obj.name, parent, ownerId: obj.ownerId, status: obj.status, progress: obj.progress, start: null, due: obj.due, unitId: obj.unitId, pillarId: obj.pillarId }, depth);
    if (o.krs) for (const r of d.krs.filter((x) => x.objectiveId === obj.id))
      add({ key: `key_result:${r.id}`, kind: "key_result", id: r.id, name: r.name, parent: k, ownerId: r.ownerId, status: r.status, progress: r.progress, start: null, due: obj.due, unitId: obj.unitId }, depth + 1);
    for (const i of d.initiatives.filter((x) => x.objectiveId === obj.id)) ini(i, k, depth + 1, obj.unitId);
  };
  const ini = (i: LabInput["initiatives"][number], parent: string | null, depth: number, unitId: string | null) => {
    const k = add({ key: `initiative:${i.id}`, kind: "initiative", id: i.id, name: i.name, parent, ownerId: i.ownerId, status: i.status, progress: i.progress, start: i.start, due: i.due, unitId, raw: i.raw }, depth);
    if (o.tasks || o.start === "initiative") for (const t of d.tasks.filter((x) => x.initiativeId === i.id))
      add({ key: `task:${t.id}`, kind: "task", id: t.id, name: t.name, parent: k, ownerId: t.ownerId, status: taskTone(t.status), progress: null, start: null, due: t.due, unitId, raw: t.status }, depth + 1);
  };
  if (o.start === "pillar") {
    for (const p of d.pillars) {
      const objs = byUnit(d.objectives.filter((x) => x.pillarId === p.id && inScope(x)));
      // The company roll-up when given; for a unit, rolled up from that unit's objectives under the pillar.
      const own = (!o.unitId || o.allUnits) && p.status !== undefined;
      const k = add({ key: `pillar:${p.id}`, kind: "pillar", id: p.id, name: p.name, parent: null, ownerId: p.ownerId ?? null,
        status: own ? p.status! : worst(objs.map((x) => x.status)), progress: own ? p.progress ?? 0 : objs.length ? Math.round(objs.reduce((s, x) => s + x.progress, 0) / objs.length) : 0, start: null, due: null, unitId: null }, 0);
      for (const x of objs) below(x, k, 1);
    }
  } else if (o.start === "unit") {
    const depts = d.units.filter((u) => (o.unitId ? u.id === o.unitId : u.parentId === d.rootId));
    for (const u of depts) {
      const objs = d.objectives.filter((x) => x.unitId === u.id);
      const k = add({ key: `unit:${u.id}`, kind: "unit", id: u.id, name: u.name, parent: null, ownerId: u.leadId, status: worst(objs.map((x) => x.status)), progress: objs.length ? Math.round(objs.reduce((s, x) => s + x.progress, 0) / objs.length) : null, start: null, due: null, unitId: u.id }, 0);
      for (const x of objs) below(x, k, 1);
    }
  } else if (o.start === "objective") {
    for (const x of byUnit(d.objectives.filter(inScope))) below(x, null, 0);
  } else if (o.start === "task") {
    // Every task of the initiatives in scope, as one flat list (each keeps its initiative's unit).
    const objs = byUnit(d.objectives.filter(inScope)).map((x) => x.id);
    const inis = [...d.initiatives.filter((x) => objs.includes(x.objectiveId))].sort((a, b) => objs.indexOf(a.objectiveId) - objs.indexOf(b.objectiveId));
    for (const i of inis) {
      const unitId = d.objectives.find((x) => x.id === i.objectiveId)?.unitId ?? null;
      for (const t of d.tasks.filter((x) => x.initiativeId === i.id))
        add({ key: `task:${t.id}`, kind: "task", id: t.id, name: t.name, parent: null, ownerId: t.ownerId, status: taskTone(t.status), progress: null, start: null, due: t.due, unitId, raw: t.status }, 0);
    }
  } else {
    const objs = byUnit(d.objectives.filter(inScope)).map((x) => x.id);
    for (const i of [...d.initiatives.filter((x) => objs.includes(x.objectiveId))].sort((a, b) => objs.indexOf(a.objectiveId) - objs.indexOf(b.objectiveId))) ini(i, null, 0, d.objectives.find((x) => x.id === i.objectiveId)?.unitId ?? null);
  }
  return search(out, o.q);
}

/** The worst status among a set, for roll-ups (off track beats at risk beats on track). */
export function worst(s: Status[]): Status {
  for (const x of ["off_track", "at_risk", "on_track", "completed"] as Status[]) if (s.includes(x)) return x;
  return "not_started";
}

/** Keep what matches the search, with its ancestors (to show where it sits) and its descendants. */
export function search(nodes: LabNode[], q: string): LabNode[] {
  const s = q.trim().toLowerCase();
  if (!s) return nodes;
  const by = new Map(nodes.map((n) => [n.key, n]));
  const keep = new Set<string>();
  for (const n of nodes) if (n.name.toLowerCase().includes(s)) {
    for (let x: LabNode | undefined = n; x; x = x.parent ? by.get(x.parent) : undefined) keep.add(x.key);
    const down = (k: string) => nodes.filter((c) => c.parent === k).forEach((c) => { keep.add(c.key); down(c.key); });
    down(n.key);
  }
  return nodes.filter((n) => keep.has(n.key));
}

export const childrenOf = (nodes: LabNode[], key: string | null) => nodes.filter((n) => n.parent === key);

/** What can be added under a node (or at the top when null), given where the view starts. */
export function addable(start: LabStart, parent: LabNode | null): LabKind[] {
  if (!parent) return start === "pillar" ? ["pillar"] : start === "objective" ? ["objective"] : [];
  return parent.kind === "pillar" || parent.kind === "unit" ? ["objective"] : parent.kind === "objective" ? ["key_result", "initiative"] : parent.kind === "initiative" ? ["task"] : [];
}

/** Task planner horizons from an as-of date: next week, the next 90 days, the next 180 days, and not scheduled (or later). */
export const HORIZONS = ["week", "d90", "d180", "later"] as const;
export type Horizon = (typeof HORIZONS)[number];
const DAY = 86_400_000;
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export function horizonOf(due: string | null, today: string): Horizon {
  if (!due) return "later";
  if (due <= addDays(today, 6)) return "week";
  if (due <= addDays(today, 90)) return "d90";
  if (due <= addDays(today, 180)) return "d180";
  return "later";
}
/** The due date a task gets when it is dropped into (or added to) a horizon. */
export const horizonDue = (h: Horizon, today: string): string | null => (h === "week" ? addDays(today, 6) : h === "d90" ? addDays(today, 45) : h === "d180" ? addDays(today, 135) : null);

/**
 * What the task planner's columns mean (Lab › Planner, Start with: initiatives). A time scale gives date buckets with
 * Overdue, Later, No date and Done around them, so every task of the initiative has a column; Status gives one column per task status.
 */
export const PLAN_SCALES = ["horizons", "weeks", "days30", "quarters", "status"] as const;
export type PlanScale = (typeof PLAN_SCALES)[number];
type TaskLike = { due: string | null; raw?: string };
export type Bucket = {
  key: string;
  /** Inclusive date range (YYYY-MM-DD) for time buckets. */
  from?: string; to?: string;
  /** What dropping a task here changes; null = not a drop target. */
  drop: { due?: string | null; status?: string } | null;
  /** Only shown when it holds something (overdue, later). */
  optional?: boolean;
  has: (t: TaskLike) => boolean;
};
const monday = (iso: string) => { const d = new Date(`${iso}T12:00:00Z`); const wd = (d.getUTCDay() + 6) % 7; return addDays(iso, -wd); };
const quarterStart = (iso: string, plus = 0) => { const d = new Date(`${iso}T12:00:00Z`); const q = Math.floor(d.getUTCMonth() / 3) + plus; const y = d.getUTCFullYear() + Math.floor(q / 4); return `${y}-${String(((q % 4) + 4) % 4 * 3 + 1).padStart(2, "0")}-01`; };

export function buckets(scale: PlanScale, today: string): Bucket[] {
  const open = (t: TaskLike) => t.raw !== "done";
  if (scale === "status") return (["to_do", "in_progress", "in_review", "blocked", "done"] as const).map((s) => ({ key: s, drop: { status: s }, has: (t: TaskLike) => (t.raw ?? "to_do") === s }));
  const range = (key: string, from: string, to: string): Bucket => ({ key, from, to, drop: { due: to, status: "to_do" }, has: (t) => open(t) && !!t.due && t.due >= from && t.due <= to });
  let mid: Bucket[];
  if (scale === "horizons") mid = [range("week", today, addDays(today, 6)), range("d90", addDays(today, 7), addDays(today, 90)), range("d180", addDays(today, 91), addDays(today, 180))];
  else if (scale === "weeks") { const m = monday(today); mid = [range("thisWeek", today, addDays(m, 6)), range("nextWeek", addDays(m, 7), addDays(m, 13)), range("weekAfter", addDays(m, 14), addDays(m, 20))]; }
  else if (scale === "days30") mid = [range("d30", today, addDays(today, 29)), range("d60", addDays(today, 30), addDays(today, 59)), range("d90b", addDays(today, 60), addDays(today, 89))];
  else mid = [range("thisQuarter", today, addDays(quarterStart(today, 1), -1)), range("nextQuarter", quarterStart(today, 1), addDays(quarterStart(today, 2), -1))];
  const last = mid[mid.length - 1]!.to!;
  return [
    { key: "overdue", drop: null, optional: true, has: (t) => open(t) && !!t.due && t.due < today },
    ...mid,
    { key: "later", from: addDays(last, 1), drop: null, optional: true, has: (t) => open(t) && !!t.due && t.due > last },
    { key: "nodate", drop: { due: null, status: "to_do" }, has: (t) => open(t) && !t.due },
    { key: "done", drop: { status: "done" }, has: (t) => t.raw === "done" },
  ];
}
