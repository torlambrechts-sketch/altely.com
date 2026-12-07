// Home dashboards (prototype scopeData, orgOv, vLWeek, dtTasks). Pure rules on the data; suggestions are not AI.
import type { InitiativeStatus, Status } from "./enums";

export type HKr = { id: string; name: string; objectiveId: string; ownerId: string | null; status: Status; progress: number; checkedIn: boolean };
export type HIni = { id: string; name: string; objectiveId: string; keyResultId: string | null; ownerId: string | null; status: InitiativeStatus; progress: number; due: string | null };
export type HKpi = { id: string; name: string; ownerId: string | null; status: Status };
export type HTask = { id: string; name: string; ownerId: string | null; initiativeId: string | null; workspaceId: string | null; sprintId: string | null; done: boolean; due: string | null };
export type HDecision = { id: string; title: string; proposedBy: string | null; voters: string[] };
export type HAction = { id: string; title: string; ownerId: string | null; due: string | null };

/** The slice of the plan a set of people works on: what they own, plus what their tasks, sprints and workspaces link to. */
export function scopeData(people: string[], d: { krs: HKr[]; inis: HIni[]; kpis: HKpi[]; tasks: HTask[]; decisions: HDecision[]; actions: HAction[]; sprintIds?: string[]; workspaceIds?: string[] }) {
  const P = new Set(people);
  const tasks = d.tasks.filter((t) => t.ownerId && P.has(t.ownerId));
  const sp = new Set(d.sprintIds ?? []), ws = new Set(d.workspaceIds ?? []);
  const linkedIni = new Set<string>();
  for (const t of d.tasks) if (t.initiativeId && ((t.ownerId && P.has(t.ownerId)) || (t.sprintId && sp.has(t.sprintId)) || (t.workspaceId && ws.has(t.workspaceId)))) linkedIni.add(t.initiativeId);
  const linkedKr = new Set(d.inis.filter((i) => linkedIni.has(i.id) && i.keyResultId).map((i) => i.keyResultId!));
  return {
    krs: d.krs.filter((k) => (k.ownerId && P.has(k.ownerId)) || linkedKr.has(k.id)),
    inis: d.inis.filter((i) => (i.ownerId && P.has(i.ownerId)) || linkedIni.has(i.id)),
    kpis: d.kpis.filter((k) => k.ownerId && P.has(k.ownerId)),
    tasks,
    decisions: d.decisions.filter((x) => (x.proposedBy && P.has(x.proposedBy)) || x.voters.some((v) => P.has(v))),
    actions: d.actions.filter((a) => a.ownerId && P.has(a.ownerId)),
  };
}
export type Scope = ReturnType<typeof scopeData>;

/** A line in the overview: its text keys, a tone for the dot, and what clicking does (open an item, or go to a page). */
export type OvRow = { title: string; titleKey?: string; meta: { key: string; vars: Record<string, string | number> }; open?: string; go?: string; tone: "off" | "risk" | "change" | "ok" | "info" };
export type OvStat = { value: string; labelKey: string; labelVars?: Record<string, string | number>; go: string; tone?: "off" | "risk" | "ok" };

const avg = (a: number[]) => (a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0);
const short = (t: string) => (t.length > 34 ? `${t.slice(0, 33)}…` : t);

/** Status now, at risk, put effort here, what to change, what drives us forward (prototype orgOv). */
export function homeOverview(s: Scope, today: string, opts: { scoped: boolean }) {
  const K = s.krs, I = s.inis, M = s.kpis;
  const off = K.filter((k) => k.status === "off_track"), risk = K.filter((k) => k.status === "at_risk"), ok = K.filter((k) => k.status === "on_track" || k.status === "completed");
  const late = I.filter((i) => i.status === "delayed" || (i.status !== "completed" && !!i.due && i.due < today));
  const mOff = M.filter((m) => m.status !== "on_track");
  const inisOf = (k: HKr) => I.filter((i) => i.keyResultId === k.id);
  const byP = (a: HKr, b: HKr) => a.progress - b.progress;

  const atRisk: OvRow[] = [
    ...off.map((k) => ({ title: k.name, meta: { key: "hd.offP", vars: { p: k.progress } }, open: `key_result:${k.id}`, tone: "off" as const })),
    ...late.map((i) => ({ title: i.name, meta: i.status === "delayed" ? { key: "hd.delayedP", vars: { p: i.progress } } : { key: "hd.overdue", vars: {} }, open: `initiative:${i.id}`, tone: "off" as const })),
    ...mOff.filter((m) => m.status === "off_track").map((m) => ({ title: m.name, meta: { key: "hd.kpiOff", vars: {} }, open: `kpi:${m.id}`, tone: "off" as const })),
    ...[...risk].sort(byP).map((k) => ({ title: k.name, meta: { key: "hd.riskP", vars: { p: k.progress } }, open: `key_result:${k.id}`, tone: "risk" as const })),
  ];
  const effort: OvRow[] = [];
  for (const k of [...off, ...[...risk].sort(byP)]) {
    const L = inisOf(k);
    const moving = L.filter((i) => i.status === "in_progress" || i.status === "under_review");
    const stuck = L.filter((i) => i.status === "delayed" || i.status === "not_started");
    if (stuck.length) for (const i of stuck) effort.push({ title: i.name, meta: { key: i.status === "delayed" ? "hd.delayedFor" : "hd.notStartedFor", vars: { kr: short(k.name) } }, open: `initiative:${i.id}`, tone: k.status === "off_track" ? "off" : "risk" });
    else if (!moving.length) effort.push({ title: k.name, meta: { key: "hd.noInitiative", vars: {} }, open: `key_result:${k.id}`, tone: "risk" });
  }
  const change: OvRow[] = [];
  for (const k of off) for (const i of inisOf(k).filter((x) => x.status === "delayed")) change.push({ title: i.name, meta: { key: "hd.resetFor", vars: { kr: short(k.name) } }, open: `initiative:${i.id}`, tone: "off", titleKey: "hd.reset" });
  for (const k of risk) for (const i of inisOf(k).filter((x) => x.status === "not_started")) change.push({ title: i.name, meta: { key: "hd.startFor", vars: { kr: short(k.name) } }, open: `initiative:${i.id}`, tone: "risk", titleKey: "hd.start" });
  for (const x of s.decisions) change.push({ title: x.title, meta: { key: "hd.waitingVote", vars: {} }, go: "decide", tone: "change", titleKey: "hd.decide" });
  for (const a of s.actions.filter((a) => a.due && a.due < today)) change.push({ title: a.title, meta: { key: "hd.overdueAction", vars: {} }, go: "actions", tone: "risk", titleKey: "hd.close" });
  for (const k of K.filter((k) => !k.checkedIn && k.status !== "on_track")) change.push({ title: k.name, meta: { key: "hd.noUpdate", vars: {} }, open: `key_result:${k.id}`, tone: "info", titleKey: "hd.getCheckIn" });
  const uniq = change.filter((x, i) => change.findIndex((y) => y.title === x.title && y.titleKey === x.titleKey) === i);
  const forward: OvRow[] = [
    ...I.filter((i) => i.status === "completed").map((i) => ({ title: i.name, meta: { key: "hd.completed", vars: {} }, open: `initiative:${i.id}`, tone: "ok" as const })),
    ...[...ok].sort((a, b) => b.progress - a.progress).map((k) => ({ title: k.name, meta: { key: "hd.onTrackP", vars: { p: k.progress } }, open: `key_result:${k.id}`, tone: "ok" as const })),
    ...M.filter((m) => m.status === "on_track").map((m) => ({ title: m.name, meta: { key: "hd.kpiOn", vars: {} }, open: `kpi:${m.id}`, tone: "ok" as const })),
  ];
  const overdueTasks = s.tasks.filter((t) => !t.done && t.due && t.due < today).length;
  const stats: OvStat[] = [
    opts.scoped ? { value: String(overdueTasks), labelKey: "hd.stat.overdue", go: "mywork", tone: overdueTasks ? "off" : undefined } : { value: `${avg(K.map((k) => k.progress))} %`, labelKey: "hd.stat.delivered", go: "plan" },
    { value: `${avg(K.map((k) => k.progress))} %`, labelKey: "hd.stat.delivered", go: "plan" },
    { value: `${ok.length} / ${K.length}`, labelKey: "hd.stat.onTrack", go: "checkins", tone: "ok" },
    { value: String(off.length + risk.length), labelKey: "hd.stat.attention", go: "checkins", tone: off.length ? "off" : "risk" },
    { value: String(late.length), labelKey: "hd.stat.delayed", go: "plan", tone: late.length ? "off" : undefined },
    { value: M.length ? `${M.length - mOff.length} / ${M.length}` : "—", labelKey: "hd.stat.kpis", go: "kpis", tone: M.length ? "risk" : undefined },
  ];
  if (!opts.scoped) stats.splice(1, 1);
  return { stats, atRisk, effort, change: uniq, forward, attention: off.length + risk.length, changes: uniq.length,
    kpisOff: mOff.map((m) => ({ title: m.name, meta: { key: `status.${m.status}`, vars: {} }, open: `kpi:${m.id}`, tone: m.status === "off_track" ? "off" : "risk" }) as OvRow),
    openActions: s.actions.map((a) => ({ title: a.title, meta: { key: a.due && a.due < today ? "hd.overdueOn" : "hd.dueOn", vars: { d: a.due ?? "" } }, go: "actions", tone: a.due && a.due < today ? "off" : "info" }) as OvRow) };
}
export type HomeOverview = ReturnType<typeof homeOverview>;

/** My tasks for the week (prototype vLWeek): due by Sunday, open ones and those done this week; open first, then by date. */
export function weekTasks<T extends { done: boolean; due: string | null }>(tasks: T[], today: string) {
  const t0 = new Date(`${today}T00:00:00Z`);
  const mon = new Date(t0.getTime() - ((t0.getUTCDay() + 6) % 7) * 864e5);
  const sun = new Date(mon.getTime() + 6 * 864e5).toISOString().slice(0, 10), monS = mon.toISOString().slice(0, 10);
  return tasks.filter((t) => t.due && t.due <= sun && (!t.done || t.due >= monS)).sort((a, b) => Number(a.done) - Number(b.done) || a.due!.localeCompare(b.due!)).slice(0, 7);
}

/** Tasks grouped Overdue / This week / Later / Done (prototype dtTasks). */
export function taskGroups<T extends { done: boolean; due: string | null }>(tasks: T[], today: string) {
  const wk = new Date(new Date(`${today}T00:00:00Z`).getTime() + 6 * 864e5).toISOString().slice(0, 10);
  return {
    overdue: tasks.filter((t) => !t.done && t.due && t.due < today),
    week: tasks.filter((t) => !t.done && t.due && t.due >= today && t.due <= wk),
    later: tasks.filter((t) => !t.done && (!t.due || t.due > wk)),
    done: tasks.filter((t) => t.done),
  };
}

/** Greeting by the hour (prototype homeHead). */
export const greetingKey = (hour: number) => (hour < 12 ? "hd.morning" : hour < 18 ? "hd.afternoon" : "hd.evening");

/** One change-log line as a text key (prototype D().log texts: "Changed status of … to Delayed", "Marked … completed"). */
export function movedText(e: { entityType: string; field: string | null; kind: string; name: string; before: unknown; after: unknown; unit: string; person: (id: string) => string }): { key: string; vars: Record<string, string | number>; statusKey?: string } {
  const v = (x: unknown) => `${x}${e.unit === "%" ? " %" : e.unit ? ` ${e.unit}` : ""}`;
  const stKey = (s: unknown) => (e.entityType === "initiative" ? `iniStatus.${s}` : `status.${s}`);
  if (e.kind !== "edited") return { key: `hd.ev.${e.kind}`, vars: { name: e.name } };
  if (e.field === "status" && e.after === "completed") return { key: "hd.ev.completed", vars: { name: e.name } };
  if (e.field === "status") return { key: "hd.ev.status", vars: { name: e.name }, statusKey: stKey(e.after) };
  if (e.field === "due" || e.field === "start") return { key: `hd.ev.${e.field}`, vars: { name: e.name, from: String(e.before ?? "—"), to: String(e.after ?? "—") } };
  if (e.field === "ownerId") return { key: "hd.ev.owner", vars: { name: e.name, who: e.person(String(e.after ?? "")) } };
  if (e.field === "target" || e.field === "current" || e.field === "baseline") return { key: `hd.ev.${e.field}`, vars: { name: e.name, from: v(e.before), to: v(e.after) } };
  return { key: "hd.ev.edited", vars: { name: e.name, field: e.field ?? "" } };
}

const SEVERITY: Status[] = ["completed", "on_track", "not_started", "at_risk", "off_track"];
/** Key results list order (prototype krList): worst status first, then lowest progress. */
export const krOrder = <K extends { status: Status; progress: number }>(krs: K[]) => [...krs].sort((a, b) => SEVERITY.indexOf(b.status) - SEVERITY.indexOf(a.status) || a.progress - b.progress);

/** Ambition progress: average of each ambition's way from base to target (prototype orgOv `amb`). */
export function ambitionProgress(items: { base?: number; current?: number; target?: number }[]) {
  const ok = items.filter((a) => typeof a.target === "number" && typeof a.base === "number" && typeof a.current === "number");
  return avg(ok.map((a) => Math.max(0, Math.min(100, Math.round(((a.current! - a.base!) / ((a.target! - a.base!) || 1)) * 100)))));
}

/** The five tiles on a unit dashboard (prototype dashTiles). Points are task estimates. */
export function unitTiles(s: Scope, d: { today: string; doneThisWeek: number; sprints: { done: number; total: number }[]; meetings: number }) {
  const open = s.tasks.filter((t) => !t.done);
  const pts = d.sprints.reduce((a, x) => ({ done: a.done + x.done, total: a.total + x.total }), { done: 0, total: 0 });
  return {
    krs: { avg: avg(s.krs.map((k) => k.progress)), total: s.krs.length, weak: s.krs.filter((k) => k.status === "off_track" || k.status === "at_risk").length },
    inis: { n: s.inis.length, avg: avg(s.inis.map((i) => i.progress)), delayed: s.inis.filter((i) => i.status === "delayed" || (i.status !== "completed" && !!i.due && i.due < d.today)).length, completed: s.inis.filter((i) => i.status === "completed").length },
    work: { open: open.length, overdue: open.filter((t) => t.due && t.due < d.today).length, doneWeek: d.doneThisWeek },
    sprints: { n: d.sprints.length, done: pts.done, total: pts.total },
    meetings: { n: d.meetings, actions: s.actions.length, votes: s.decisions.length },
  };
}

/** Health of a unit in a units table (prototype unitTable): any key result off track → off track; at risk or overdue work → at risk. */
export function unitHealth(s: Scope, today: string): Status {
  if (s.krs.some((k) => k.status === "off_track")) return "off_track";
  if (s.krs.some((k) => k.status === "at_risk") || s.tasks.some((t) => !t.done && t.due && t.due < today)) return "at_risk";
  return "on_track";
}

/** Dashboard tabs per Home view (prototype DTABS). */
export const UNIT_TABS = {
  team: ["ov", "krs", "work", "ck", "ppl"],
  department: ["ov", "krs", "kpi", "teams", "iw"],
  organization: ["ov", "krs", "kpi", "dep", "del", "gov"],
} as const;
