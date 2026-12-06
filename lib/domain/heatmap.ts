// Plan › Heat map: status rules (docs/heatmap.md, prototype hmIs, hmTs, hmIniCell, hmTaskCell, hmKpiCell, hmKpiHealth, hmCols, unitPeople).
import type { InitiativeStatus, Status, TaskStatus, UnitType } from "./enums";
import { kpiStatus } from "./progress";

/** A heat-map status: the plan statuses plus Late (shown in Off track colours with the word Late). */
export type HeatStatus = Status | "late";

/** Best to worst. */
export const HEAT_SEVERITY: HeatStatus[] = ["completed", "on_track", "not_started", "at_risk", "late", "off_track"];
export const worse = (a: HeatStatus, b: HeatStatus): HeatStatus => (HEAT_SEVERITY.indexOf(a) >= HEAT_SEVERITY.indexOf(b) ? a : b);

/** The org's current date (YYYY-MM-DD): an "as of" date when the org sets one (the demo does), otherwise today. */
export const asOfDate = (settings: { asOf?: string } | null | undefined, now = new Date()) => settings?.asOf ?? now.toISOString().slice(0, 10);

const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export type HeatCheckIn = { status: Status; at: string };

/** Initiative: Completed; else the latest check-in since it started when it says off or at risk; else from its status. */
export function initiativeHeat(i: { status: InitiativeStatus; start: string | null }, last: HeatCheckIn | null): HeatStatus {
  if (i.status === "completed") return "completed";
  if (last && last.at >= (i.start ?? "")) {
    if (last.status === "off_track") return "off_track";
    if (last.status === "at_risk") return "at_risk";
  }
  return ({ delayed: "off_track", under_review: "at_risk", not_started: "not_started", in_progress: "on_track" } as const)[i.status];
}

/** Task: Completed if done; Off track if blocked; Late if past due; On track if under way or due within 14 days; else Not started. */
export function taskHeat(t: { status: TaskStatus; due: string | null }, today: string): HeatStatus {
  if (t.status === "done") return "completed";
  if (t.status === "blocked") return "off_track";
  if (t.due && t.due < today) return "late";
  if (t.status === "in_progress" || t.status === "in_review" || (t.due && days(today, t.due) <= 14)) return "on_track";
  return "not_started";
}

/** Days late (positive) for a task past its due date. */
export const daysLate = (due: string, today: string) => days(due, today);

/** Tasks under an initiative: Late, Off track, At risk, On track, Not started, Completed; then by due date, none last. */
const TASK_ORDER: Record<HeatStatus, number> = { late: 0, off_track: 1, at_risk: 2, on_track: 3, not_started: 4, completed: 5 };
export const sortTasks = <T extends { heat: HeatStatus; due: string | null }>(ts: T[]) =>
  [...ts].sort((a, b) => TASK_ORDER[a.heat] - TASK_ORDER[b.heat] || (a.due ?? "9").localeCompare(b.due ?? "9"));

/** KPIs inside a pillar: Off track, At risk, On track. */
const KPI_ORDER: Partial<Record<Status, number>> = { off_track: 0, at_risk: 1, on_track: 2 };
export const sortKpis = <K extends { status: Status }>(ks: K[]) => [...ks].sort((a, b) => (KPI_ORDER[a.status] ?? 3) - (KPI_ORDER[b.status] ?? 3));

/** Second line of an initiative cell (rendered with ui_strings). */
export type IniCellNote = { kind: "late"; n: number } | { kind: "all_done" } | { kind: "done"; n: number } | { kind: "next"; due: string } | { kind: "own"; status: HeatStatus } | { kind: "on_plan" };
export type IniCell = { status: HeatStatus; tasks: number; owner: boolean; note: IniCellNote };

/**
 * Initiative × unit cell (five steps):
 * 1 the initiative's tasks owned by the unit's people, and whether the unit holds the initiative owner;
 * 2 neither → null (striped, no part);
 * 3 any late → Late; all done → Completed; any on track → On track; else Not started;
 * 4 when the unit owns it, the worse of that and the initiative's own status (a completed initiative → Completed);
 * 5 top line N tasks or Owner; second line Owner · first of n late, all done, n done, next due, on plan.
 */
export function initiativeCell(ini: { ownerId: string | null; heat: HeatStatus }, tasks: { ownerId: string | null; heat: HeatStatus; due: string | null }[], people: Set<string>): IniCell | null {
  const ts = tasks.filter((t) => t.ownerId && people.has(t.ownerId));
  const owner = !!ini.ownerId && people.has(ini.ownerId);
  if (!ts.length && !owner) return null;
  const late = ts.filter((t) => t.heat === "late").length;
  const done = ts.filter((t) => t.heat === "completed").length;
  let status: HeatStatus = late ? "late" : ts.length && done === ts.length ? "completed" : ts.some((t) => t.heat === "on_track") ? "on_track" : "not_started";
  if (owner) status = ini.heat === "completed" ? "completed" : worse(status, ini.heat);
  const next = ts.filter((t) => t.heat !== "completed" && t.due).sort((a, b) => a.due!.localeCompare(b.due!))[0];
  const note: IniCellNote = late ? { kind: "late", n: late }
    : ts.length && done === ts.length ? { kind: "all_done" }
    : done ? { kind: "done", n: done }
    : next ? { kind: "next", due: next.due! }
    : owner && !ts.length ? { kind: "own", status: ini.heat }
    : { kind: "on_plan" };
  return { status, tasks: ts.length, owner, note };
}

/** Task × unit cell: only the unit that holds the task owner. */
export const taskCell = (t: { ownerId: string | null; heat: HeatStatus }, people: Set<string>): HeatStatus | null => (t.ownerId && people.has(t.ownerId) ? t.heat : null);

/** KPI: % of target, capped 0–100 (prototype kpiAtt). */
export function kpiAttainment(k: { value: number; target: number; direction: "up" | "down" }) {
  if (!k.target || !k.value) return 0;
  const r = k.direction === "down" ? k.target / k.value : k.value / k.target;
  return Math.max(0, Math.min(100, Math.round(r * 100)));
}
/** KPI × unit cell: only the unit that holds the KPI owner. */
export function kpiCell(k: { ownerId: string | null; value: number; target: number; direction: "up" | "down"; band: number }, people: Set<string>) {
  if (!k.ownerId || !people.has(k.ownerId)) return null;
  return { status: kpiStatus(k), value: k.value, attainment: kpiAttainment(k) };
}
/** Change since the previous value; under 0.5 % of the target counts as no change. `good` = moved the right way. */
export function kpiChange(k: { value: number; previous: number | null; target: number; direction: "up" | "down" }) {
  const raw = k.previous == null ? 0 : k.value - k.previous;
  const delta = Math.abs(raw) < Math.abs(k.target || 1) * 0.005 ? 0 : Math.round(raw * 100) / 100;
  return { delta, good: k.direction === "down" ? delta < 0 : delta > 0 };
}

type U = { id: string; type: UnitType; parentId: string | null; leadId: string | null };

/** Columns: company scope → every department; a department or team → its child units, or the unit itself when it has none. */
export function heatColumns<T extends U>(units: T[], scope: T | null): T[] {
  if (!scope || !scope.parentId) return units.filter((u) => u.type === "department");
  const kids = units.filter((u) => u.parentId === scope.id);
  return kids.length ? kids : [scope];
}

/** A unit's people: its members and lead, including every unit below it (prototype unitPeople). */
export function unitPeople(units: U[], members: { unitId: string; personId: string }[], unitId: string): Set<string> {
  const out = new Set<string>();
  const walk = (id: string) => {
    const u = units.find((x) => x.id === id);
    if (!u) return;
    if (u.leadId) out.add(u.leadId);
    members.filter((m) => m.unitId === id).forEach((m) => out.add(m.personId));
    units.filter((x) => x.parentId === id).forEach((c) => walk(c.id));
  };
  walk(unitId);
  return out;
}

/** Rows open by default unless On track or Completed (prototype hmRows). */
export const openByDefault = (s: HeatStatus) => s !== "on_track" && s !== "completed";
