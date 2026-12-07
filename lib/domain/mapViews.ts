// Map views (prototype vMDrill, vMView, vMContrib, vMRisk, vMapCascade): pure layout and selection rules.
import type { Status } from "./enums";

/** Map status filter (prototype mStF / mPass): all, needs attention (off track or at risk), or one status. */
export const MAP_STATUS = ["att", "off_track", "at_risk", "on_track"] as const;
export function passStatus(filter: string | undefined, s: Status | undefined) {
  if (!filter) return true;
  if (filter === "att") return s === "off_track" || s === "at_risk";
  return s === filter;
}

/** The objective the Objective map opens on: the one asked for, else the first off track, else the first. */
export function defaultObjective<O extends { id: string }>(objs: O[], status: (id: string) => Status | undefined, asked?: string | null) {
  return objs.find((o) => o.id === asked) ?? objs.find((o) => status(o.id) === "off_track") ?? objs[0] ?? null;
}

type Obj = { id: string; supportsId: string | null };
type Dep = { from: { type: string; id: string } | undefined; to: { type: string; id: string } | undefined; kind: "blocks" | "depends_on" };
/**
 * One objective and its web (prototype vMDrill): what it contributes to, who contributes, measures (key results),
 * actions (initiatives) and relationships (linked KPIs, and blockers/dependencies on it, its key results or its initiatives).
 */
export function objectiveWeb(id: string, d: { objectives: Obj[]; keyResults: { id: string; objectiveId: string }[]; initiatives: { id: string; objectiveId: string }[]; kpis: { id: string; objectiveId: string | null }[]; deps: Dep[]; krLead: Record<string, string> }) {
  const o = d.objectives.find((x) => x.id === id);
  const measures = d.keyResults.filter((k) => k.objectiveId === id).map((k) => k.id);
  const actions = d.initiatives.filter((i) => i.objectiveId === id).map((i) => i.id);
  const mine = new Set([`objective:${id}`, ...measures.map((k) => `key_result:${k}`), ...actions.map((i) => `initiative:${i}`)]);
  const key = (x: { type: string; id: string } | undefined) => (x ? `${x.type}:${x.id}` : "");
  const rel: { type: string; id: string; label: "lead" | "blocks" | "depends_on" }[] = [];
  for (const k of d.kpis) if (k.objectiveId === id || measures.some((m) => d.krLead[m] === k.id)) rel.push({ type: "kpi", id: k.id, label: "lead" });
  for (const x of d.deps) {
    if (x.to && x.from && mine.has(key(x.to)) && !mine.has(key(x.from))) rel.push({ type: x.from.type, id: x.from.id, label: x.kind === "blocks" ? "blocks" : "depends_on" });
    else if (x.to && x.from && mine.has(key(x.from)) && !mine.has(key(x.to))) rel.push({ type: x.to.type, id: x.to.id, label: "depends_on" });
  }
  return {
    target: o?.supportsId ? [o.supportsId] : [],
    contributors: d.objectives.filter((x) => x.supportsId === id).map((x) => x.id),
    measures, actions, rel: rel.filter((r, i) => rel.findIndex((q) => q.type === r.type && q.id === r.id) === i),
  };
}

/** Everything connected to the picked item in the Viewer (prototype svRel): its objective, key result, initiatives and tasks. */
export function viewerChain(key: string | null, d: { keyResults: { id: string; objectiveId: string }[]; initiatives: { id: string; objectiveId: string }[]; tasks: { id: string; initiativeId: string | null }[]; iniKr: Record<string, string> }) {
  if (!key) return null;
  const R = new Set([key]);
  const [t, id] = key.split(":") as [string, string];
  const addIni = (i: string) => { R.add(`initiative:${i}`); d.tasks.filter((x) => x.initiativeId === i).forEach((x) => R.add(`task:${x.id}`)); };
  const up = (i: string) => { const ini = d.initiatives.find((x) => x.id === i); if (!ini) return; R.add(`objective:${ini.objectiveId}`); const k = d.iniKr[i]; if (k) R.add(`key_result:${k}`); };
  if (t === "objective") { d.keyResults.filter((k) => k.objectiveId === id).forEach((k) => R.add(`key_result:${k.id}`)); d.initiatives.filter((i) => i.objectiveId === id).forEach((i) => addIni(i.id)); }
  else if (t === "key_result") { const k = d.keyResults.find((x) => x.id === id); if (k) R.add(`objective:${k.objectiveId}`); d.initiatives.filter((i) => d.iniKr[i.id] === id).forEach((i) => addIni(i.id)); }
  else if (t === "initiative") { up(id); addIni(id); }
  else if (t === "task") { const x = d.tasks.find((y) => y.id === id); if (x?.initiativeId) { up(x.initiativeId); R.add(`initiative:${x.initiativeId}`); } }
  return R;
}

const DAY = 864e5;
const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const iso = (n: number) => new Date(n).toISOString().slice(0, 10);
/** Six months on the Risks axis, starting two months before today (prototype pWin / pMonths). */
export function monthAxis(today: string, months = 6) {
  const d = new Date(ms(today));
  const start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2, 1);
  const out = Array.from({ length: months }, (_, i) => { const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2 + i, 1)); return { start: iso(m.getTime()), month: m.getUTCMonth(), year: m.getUTCFullYear() }; });
  const end = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - 2 + months, 1);
  return { start, end, months: out };
}
/**
 * Risks layout (prototype vMRisk): cards sit by start date on the month axis; a card goes on the first row where it fits.
 * Returns x/y per key, the Today x and the number of rows.
 */
export function riskLayout(items: { key: string; start: string }[], today: string, o: { width: number; card: number; rowH: number; top: number }) {
  const ax = monthAxis(today);
  const xOf = (d: string) => Math.max(0, Math.min(o.width - o.card, ((ms(d) - ax.start) / (ax.end - ax.start)) * o.width));
  const rows: number[] = [];
  const pos: Record<string, { x: number; y: number }> = {};
  for (const it of [...items].sort((a, b) => a.start.localeCompare(b.start))) {
    const x = xOf(it.start);
    let r = rows.findIndex((end) => end < x - 10);
    if (r < 0) { rows.push(0); r = rows.length - 1; }
    rows[r] = x + o.card;
    pos[it.key] = { x, y: o.top + r * o.rowH };
  }
  return { pos, today: ((ms(today) - ax.start) / (ax.end - ax.start)) * o.width, rows: rows.length, axis: ax };
}
/** A task's place on the Risks axis: its start, else a few days before it is due (prototype dOf). */
export const taskStart = (due: string | null, today: string) => iso(ms(due ?? today) - 5 * DAY);

/** Contributions lane of a person (prototype mUnitOf): the department they are a member of, else the one they lead, else the root. */
export function laneOf(units: { id: string; parentId: string | null; type: string; leadId: string | null }[], members: { unitId: string; personId: string }[], personId: string | null) {
  const dept = units.filter((u) => u.type === "department");
  return (personId && (dept.find((u) => members.some((m) => m.unitId === u.id && m.personId === personId)) ?? dept.find((u) => u.leadId === personId))?.id) || units.find((u) => !u.parentId)?.id || "";
}
/** Objectives on the path of the selected one in Contributions: what it feeds (up the chain) and what feeds it directly. */
export function contribPath(sel: string | null, objs: Obj[]) {
  if (!sel) return null;
  const on = new Set([sel]);
  for (let x = objs.find((o) => o.id === sel); x?.supportsId && !on.has(x.supportsId); x = objs.find((o) => o.id === x!.supportsId)) on.add(x.supportsId);
  objs.filter((o) => o.supportsId === sel).forEach((o) => on.add(o.id));
  return on;
}

/** A task's status on the maps: done is completed, open and past due is off track, else on track. */
export function taskTone(status: string, due: string | null, today: string): Status {
  if (status === "done") return "completed";
  return due && due < today ? "off_track" : "on_track";
}

/** The key result an initiative moves: its own when it belongs to the same objective, else its objective's first (prototype iniKr). */
export function initiativeKrs(inis: { id: string; objectiveId: string }[], krs: { id: string; objectiveId: string }[], own: Record<string, string>) {
  const out: Record<string, string> = {};
  for (const i of inis) {
    const k = krs.find((x) => x.id === own[i.id] && x.objectiveId === i.objectiveId) ?? krs.find((x) => x.objectiveId === i.objectiveId);
    if (k) out[i.id] = k.id;
  }
  return out;
}
