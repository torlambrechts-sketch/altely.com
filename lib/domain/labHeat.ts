// Lab › Planner heat map: rows (pillars, objectives or initiatives) × columns (departments, units or owners); each cell lists
// the next level down — objectives under a pillar, initiatives under an objective, tasks under an initiative. Pure functions.
import type { Status } from "./enums";
import { taskTone } from "./progress";
import { worst, type LabInput } from "./lab";

export const HEAT_ROWS = ["pillar", "objective", "initiative"] as const;
export type HeatRowKind = (typeof HEAT_ROWS)[number];
export const HEAT_COLS = ["department", "unit", "owner"] as const;
export type HeatColKind = (typeof HEAT_COLS)[number];
/** What a cell lists for each row kind. */
export const HEAT_ITEM: Record<HeatRowKind, "objective" | "initiative" | "task"> = { pillar: "objective", objective: "initiative", initiative: "task" };
/** The column key for the company (and for anything without a unit or owner). */
export const COMPANY = "company";

export type HeatInput = LabInput & { pillars: (LabInput["pillars"][number] & { status?: Status; progress?: number })[]; homeUnit: Record<string, string>; people: { id: string; name: string }[] };
export type HeatItem = { id: string; name: string; status: Status; ownerId: string | null; unitId: string | null };
export type HeatRow = { id: string; name: string; ownerId: string | null; status: Status; progress: number; unitId: string | null; cells: Record<string, HeatItem[]> };
export type HeatCol = { key: string; unitId: string | null; personId: string | null };

/** The department a unit belongs to (itself for a department, its ancestor under the top unit for a team or country). */
export function deptOf(d: Pick<LabInput, "units" | "rootId">, unitId: string | null): string | null {
  let u = d.units.find((x) => x.id === unitId);
  for (let i = 0; u && u.parentId !== d.rootId && i < 8; i++) u = d.units.find((x) => x.id === u!.parentId);
  return u && u.parentId === d.rootId ? u.id : null;
}
/** Units in org-chart order: each department followed by its teams and countries. */
export function unitOrder(d: Pick<LabInput, "units" | "rootId">): string[] {
  const out: string[] = [];
  const walk = (p: string) => d.units.filter((x) => x.parentId === p).forEach((x) => { out.push(x.id); walk(x.id); });
  walk(d.rootId);
  return out;
}

export type HeatOptions = { rows: HeatRowKind; cols: HeatColKind; dept: string; q: string };

/** Build the heat map: its columns and its rows with the items in each cell. */
export function heatGrid(d: HeatInput, o: HeatOptions): { cols: HeatCol[]; rows: HeatRow[] } {
  const obj = (id: string | null) => d.objectives.find((x) => x.id === id);
  // The company objective a (unit) objective ladders up to.
  const top = (id: string): string | null => { let x = obj(id); for (let i = 0; x?.unitId && i < 8; i++) x = obj(x.supportsId); return x && !x.unitId ? x.id : null; };
  const inDept = (u: string | null) => !o.dept || deptOf(d, u) === o.dept;
  const colOf = (unitId: string | null, ownerId: string | null) =>
    o.cols === "owner" ? ownerId ?? COMPANY : o.cols === "department" ? deptOf(d, unitId) ?? COMPANY : unitId ?? COMPANY;

  const rows: HeatRow[] = [];
  const cell = (r: HeatRow, it: HeatItem, key: string) => { (r.cells[key] ??= []).push(it); };
  if (o.rows === "pillar") {
    for (const p of d.pillars) {
      const r: HeatRow = { id: p.id, name: p.name, ownerId: p.ownerId ?? null, status: p.status ?? "not_started", progress: p.progress ?? 0, unitId: null, cells: {} };
      for (const x of d.objectives.filter((y) => y.pillarId === p.id)) cell(r, { id: x.id, name: x.name, status: x.status, ownerId: x.ownerId, unitId: x.unitId }, colOf(x.unitId, x.ownerId));
      rows.push(r);
    }
  } else if (o.rows === "objective") {
    for (const c of d.objectives.filter((x) => !x.unitId)) {
      const r: HeatRow = { id: c.id, name: c.name, ownerId: c.ownerId, status: c.status, progress: c.progress, unitId: null, cells: {} };
      for (const i of d.initiatives.filter((y) => top(y.objectiveId) === c.id)) {
        const u = obj(i.objectiveId)?.unitId ?? null;
        cell(r, { id: i.id, name: i.name, status: i.status, ownerId: i.ownerId, unitId: u }, colOf(u, i.ownerId));
      }
      rows.push(r);
    }
  } else {
    for (const i of d.initiatives) {
      const u = obj(i.objectiveId)?.unitId ?? null;
      const r: HeatRow = { id: i.id, name: i.name, ownerId: i.ownerId, status: i.status, progress: i.progress, unitId: u, cells: {} };
      // A task sits in its owner's column: their department, unit or themselves.
      for (const t of d.tasks.filter((y) => y.initiativeId === i.id)) {
        const home = t.ownerId ? d.homeUnit[t.ownerId] ?? null : null;
        cell(r, { id: t.id, name: t.name, status: taskTone(t.status), ownerId: t.ownerId, unitId: home }, colOf(home, t.ownerId));
      }
      rows.push(r);
    }
  }

  // Columns: the company, then the departments (or every unit in org order, or every owner who has something here).
  let cols: HeatCol[];
  if (o.cols === "owner") {
    const owners = new Set(rows.flatMap((r) => Object.values(r.cells).flat().map((x) => x.ownerId)).filter(Boolean) as string[]);
    cols = d.people.filter((p) => owners.has(p.id) && (!o.dept || inDept(d.homeUnit[p.id] ?? null))).sort((a, b) => a.name.localeCompare(b.name)).map((p) => ({ key: p.id, unitId: d.homeUnit[p.id] ?? null, personId: p.id }));
  } else {
    const ids = o.cols === "department" ? d.units.filter((u) => u.parentId === d.rootId).map((u) => u.id) : unitOrder(d);
    cols = [{ key: COMPANY, unitId: null, personId: null }, ...ids.filter((u) => inDept(u)).map((u) => ({ key: u, unitId: u, personId: null }))];
  }
  const keys = new Set(cols.map((c) => c.key));
  // Search keeps rows whose name or any item matches; the department filter keeps rows with something in its columns (pillars always stay).
  const s = o.q.trim().toLowerCase();
  const kept = rows.filter((r) => (!s || r.name.toLowerCase().includes(s) || Object.values(r.cells).flat().some((x) => x.name.toLowerCase().includes(s)))
    && (!o.dept || o.rows === "pillar" || Object.entries(r.cells).some(([k, v]) => k !== COMPANY && keys.has(k) && v.length)));
  return { cols, rows: kept };
}

/** A cell's colour: the worst status among its items. */
export const cellStatus = (items: HeatItem[]): Status | null => (items.length ? worst(items.map((x) => x.status)) : null);
