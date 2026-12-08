"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { PurposeTiles } from "../PurposeTiles";
import { DataTable, type Column } from "../DataTable";
import { KanbanBoard } from "../KanbanBoard";
import { OutlineTree, type OutlineNode } from "../OutlineTree";
import { Timeline, type TimelineRow } from "../Timeline";
import { MapCanvas, MapNode, MapEdges, useMapPref, type MapEdge } from "../map/MapCanvas";
import { useApp, useT } from "../Strings";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, TextInput } from "../Field";
import { useWrite } from "../useWrite";
import { useItem, fromControl } from "../drawer/useItem";
import { cn } from "../cn";
import { Editable, DateCell, OwnerPick, Person, Pill, AddButton, DeleteX, TypeChip, useOps, fmtDay, type Kind } from "../builder/kit";
import { addDeptObjective } from "@/lib/db/deptActions";
import { layoutTree } from "@/lib/domain/mapLayout";
import { calculatedInitiativeStatus } from "@/lib/domain/progress";
import { INITIATIVE_STATUSES, STATUSES, TASK_STATUSES } from "@/lib/domain/enums";
import { LAB_STARTS, LAB_VIEWS, addable, buildTree, childrenOf, type LabKind, type LabNode, type LabStart, type LabView } from "@/lib/domain/lab";
import type { PlannerData } from "@/lib/db/planner";
import { HeatGrid, HeatRow, HeatName, HeatListCell } from "../heat/HeatMap";
import { addDays, buckets, PLAN_SCALES, type Bucket, type PlanScale } from "@/lib/domain/lab";
import { HEAT_COLS, HEAT_ITEM, HEAT_ROWS, cellStatus, heatGrid, type HeatColKind, type HeatRowKind } from "@/lib/domain/labHeat";
import { LinkModal } from "../planner/PlannerView";
import * as Popover from "@radix-ui/react-popover";
import { Icon } from "../Icon";

type P = PlannerData;
const KIT_KIND = (k: LabKind): Kind => (k === "unit" ? "pillar" : k);

/** Shared helpers for every Lab view: people, editing rights, writes, opening an item. */
function useLab(d: P, unit = "", editing = false, allUnits = false) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const ops = useOps();
  const { open, isSelected } = useItem();
  // allowed: may this person edit at all (shows the Edit switch); canEdit: allowed and the Edit switch is on.
  const allowed = d.isAdmin || d.leadOf.length > 0;
  const canEdit = allowed && editing;
  const kit = { people: d.people, canEdit } as never;
  // Colour by department (tokens --cat-0..7, in org order): a team or country takes its department's colour; the company is navy.
  const depts = d.units.filter((x) => x.parentId === d.company.rootId);
  const deptOf = (u: string | null): string | null => { let x = d.units.find((y) => y.id === u); for (let i = 0; x && x.parentId !== d.company.rootId && i < 6; i++) x = d.units.find((y) => y.id === x!.parentId); return x?.id ?? null; };
  const unitColor = (u: string | null) => { const dep = deptOf(u); return dep ? `var(--cat-${Math.max(0, depts.findIndex((x) => x.id === dep)) % 8})` : "var(--navy)"; };
  const unitName = (u: string | null) => d.units.find((x) => x.id === u)?.name ?? d.company.name;
  const may = (n: LabNode) => canEdit && n.kind !== "unit" && (d.isAdmin || n.ownerId === d.me || (!!n.unitId && d.leadOf.includes(n.unitId)));
  const rename = (n: LabNode, name: string) => n.kind !== "unit" && ops.set(KIT_KIND(n.kind), n.id, { name });
  const owner = (n: LabNode, ownerId: string | null) => n.kind !== "unit" && ops.set(KIT_KIND(n.kind), n.id, { ownerId });
  const dates = (n: LabNode, start: string | null, due: string | null) =>
    n.kind === "initiative" ? ops.set("initiative", n.id, { start, due }) : n.kind === "task" || n.kind === "objective" ? ops.set(n.kind, n.id, { due }) : undefined;
  /** Add a child (or a top-level item) with a default name; tasks can get a due date (the planner horizons). */
  const add = (kind: LabKind, parent: LabNode | null, due?: string | null, extra: { name?: string; ownerId?: string | null; supportsId?: string | null; unitId?: string | null } = {}) => {
    const name = extra.name?.trim() || t(`sb.new.${kind}`);
    const ownerId = extra.ownerId ?? null;
    if (kind === "pillar") return ops.add("pillar", { name });
    if (kind === "objective") {
      // A new objective lands where the view is looking: under the unit picked in "Unit" (or the unit column), in the pillar it was added under.
      // It always gets a pillar, so it is not filed as "run the business" (which the planner leaves out).
      const unitId = parent?.kind === "unit" ? parent.id : extra.unitId !== undefined ? extra.unitId : unit || null;
      const pillarId = parent?.kind === "pillar" ? parent.id : d.pillars[0]?.id ?? null;
      if (unitId) return run(() => addDeptObjective(slug, unitId, { name, pillarId, supportsId: extra.supportsId ?? null, ownerId }));
      return ops.add("objective", { name, pillarId, ownerId, due: due ?? null });
    }
    if (kind === "key_result" && parent) return ops.add("key_result", { name, ownerId, objectiveId: parent.id, baseline: 0, current: 0, target: 100, unitLabel: "%", status: "not_started" });
    if (kind === "initiative" && parent) return ops.add("initiative", { name, ownerId, objectiveId: parent.id, status: "not_started", progress: 0, due: due ?? null });
    if (kind === "task" && parent) return ops.add("task", { name, ownerId, initiativeId: parent.id, due: due ?? null });
  };
  return { t, ops, open, isSelected, allowed, canEdit, kit, may, rename, owner, dates, add, run, slug, allUnits, unitColor, unitName, depts };
}
type L = ReturnType<typeof useLab>;

/**
 * Lab › Planner (experimental): one view for the whole strategy — see it, edit it inline, compare units and plan work.
 * Start with a pillar, unit, objective or initiative; show it as columns, outline, list, kanban, timeline or map.
 * URL: ?view= &start= &unit= &compare= &level=
 */
export function LabPlanner({ d }: { d: P }) {
  const t = useT();
  const path = usePathname();
  const params = useSearchParams();
  const pick = <T extends string>(k: string, all: readonly T[], dflt: T): T => ((all as readonly string[]).includes(params.get(k) ?? "") ? (params.get(k) as T) : dflt);
  // Views and filters switch on the client (all data is on the page); the URL keeps them for links and reloads.
  const [state, setState] = useState(() => ({
    view: pick<LabView>("view", LAB_VIEWS, "columns"), start: pick<LabStart>("start", LAB_STARTS, "pillar"),
    unit: params.get("unit") ?? "", compare: params.get("compare") ?? "", level: params.get("level") ?? "initiative", krs: "1", tasks: "1", edit: params.get("edit") === "1" ? "1" : "", all: params.get("all") === "1" ? "1" : "",
    scale: pick<PlanScale>("scale", PLAN_SCALES, "horizons"), hrows: pick<HeatRowKind>("hrows", HEAT_ROWS, "pillar"), hcols: pick<HeatColKind>("hcols", HEAT_COLS, "department"), dept: params.get("dept") ?? "",
  }));
  const [q, setQ] = useState("");
  const set = (patch: Partial<typeof state>) => {
    const next = { ...state, ...patch };
    setState(next);
    const u = new URLSearchParams(params.toString());
    for (const k of ["view", "start", "unit", "compare", "level", "edit", "all", "hrows", "hcols", "dept", "scale"] as const) { if (next[k]) u.set(k, next[k]); else u.delete(k); }
    window.history.replaceState(null, "", `${path}?${u}`);
  };
  const allUnits = state.all === "1" && state.start !== "unit";
  const L = useLab(d, state.unit, state.edit === "1", allUnits);
  const nodes = buildTree({ ...d, rootId: d.company.rootId ?? "", objectives: d.objectives, initiatives: d.initiatives.map((i) => ({ ...i, raw: i.raw })) },
    { start: state.start, unitId: state.unit, krs: state.krs === "1", tasks: state.tasks === "1", q, allUnits });
  const units = d.units.filter((u) => u.parentId === d.company.rootId || d.units.some((p) => p.id === u.parentId && p.parentId === d.company.rootId));
  const unitOpts = units.map((u) => ({ value: u.id, label: u.name }));
  const values: FilterValues = { start: state.start, unit: state.unit, compare: state.compare, level: state.level, krs: state.krs, tasks: state.tasks, edit: state.edit, all: state.all, hrows: state.hrows, hcols: state.hcols, dept: state.dept };
  // Start with: in Columns it is the first column's header (PV1); in the other views it sits in the Filter menu, so the line stays one row.
  const inline = [
    // With All units on, every unit is shown, so the Unit picker steps aside.
    ...(allUnits ? [] : [{ key: "unit", label: t("lab.unit"), all: state.start === "unit" ? t("lab.allDepartments") : t("lab.company"), options: unitOpts }]),
  ];
  // Level (List, Kanban) and Compare sit in the filter menu on the same line, so the line stays one row.
  const filters = [
    ...(state.view === "columns" ? [] : [{ key: "start", label: t("lab.startWith"), options: LAB_STARTS.map((s) => ({ value: s, label: t(`lab.start.${s}`) })) }]),
    ...(state.view === "list" || state.view === "kanban" ? [{ key: "level", label: t("lab.level"), options: (["objective", "key_result", "initiative", "task"] as const).filter((k) => state.view === "list" || k !== "objective").map((k) => ({ value: k, label: t(`plan.type.${k}`) })) }] : []),
    { key: "compare", label: t("lab.compare"), options: unitOpts.filter((u) => u.value !== state.unit) },
  ];
  // Edit is off by default: the views are read-only until it is switched on (only shown to people who may edit).
  const toggles = [...(state.start === "unit" ? [] : [{ key: "all", label: t("lab.allUnits"), icon: "layers" }]), ...(state.start === "initiative" ? [] : [{ key: "krs", label: t("lab.showKrs") }, { key: "tasks", label: t("lab.showTasks") }]), ...(L.allowed ? [{ key: "edit", label: t("lab.edit"), icon: "pencil" }] : [])];
  // Heat map: its own line — rows, columns, department — plus Edit.
  const heat = state.view === "heatmap";
  const depts = d.units.filter((u) => u.parentId === d.company.rootId);
  const heatInline = [
    { key: "hrows", label: t("lab.heat.rows"), options: HEAT_ROWS.map((r) => ({ value: r, label: t(`lab.heat.row.${r}`) })) },
    { key: "hcols", label: t("lab.heat.cols"), options: HEAT_COLS.map((c) => ({ value: c, label: t(`lab.heat.col.${c}`) })) },
    { key: "dept", label: t("lab.heat.dept"), all: t("lab.allDepartments"), options: depts.map((u) => ({ value: u.id, label: u.name })) },
  ];
  // Purpose tiles (PV1): each is a starting point for the same view.
  const purpose = state.compare ? "align" : state.start === "initiative" ? "execute" : state.view === "list" || state.view === "kanban" ? "review" : "plan";
  const choose = (p: string) => {
    const other = units.find((u) => u.id !== state.unit && u.parentId === d.company.rootId)?.id ?? "";
    if (p === "plan") set({ view: "columns", start: state.start === "initiative" ? "pillar" : state.start, compare: "" });
    if (p === "align") set({ view: "columns", start: "unit", compare: other });
    if (p === "execute") set({ view: "columns", start: "initiative", compare: "" });
    if (p === "review") set({ view: "list", level: "key_result", start: state.start === "initiative" ? "pillar" : state.start, compare: "" });
  };
  return (
    <>
      <PurposeTiles label={t("lab.purpose")} value={purpose} onChange={choose}
        options={(["plan", "align", "execute", "review"] as const).map((p) => ({ value: p, title: t(`lab.purpose.${p}`), sub: t(`lab.purpose.${p}.sub`), icon: { plan: "align-left", align: "link", execute: "play", review: "chart-line" }[p] }))} />
      {state.compare && d.units.some((u) => u.id === state.compare) && <Compare d={d} L={L} a={state.unit} b={state.compare} onClose={() => set({ compare: "" })} />}
      <ContentBox boxKey="lab-planner" title={t(`lab.view.${state.view}`)} sub={t(`lab.sub.${state.view === "columns" && state.start === "initiative" ? "horizons" : state.view}`)}
        actions={<ViewSwitch label={t("lab.views")} value={state.view} onChange={(v) => set({ view: v as LabView })} options={LAB_VIEWS.map((v) => ({ value: v, label: t(`lab.view.${v}`) }))} />}
        bar={<FilterBar filterSetId="lab" placeholder={t("lab.search")} q={q} onQ={setQ} inline={heat ? heatInline : inline} filters={heat ? [] : filters}
          toggles={heat ? toggles.filter((x) => x.key === "edit") : toggles} values={values}
          onValues={(v) => set(heat
            ? { hrows: (v.hrows as HeatRowKind) ?? state.hrows, hcols: (v.hcols as HeatColKind) ?? state.hcols, dept: v.dept ?? "", edit: v.edit ?? "" }
            : { start: v.start as LabStart, unit: v.unit ?? "", compare: v.compare ?? "", level: v.level ?? state.level, krs: v.krs ?? state.krs, tasks: v.tasks ?? state.tasks, edit: v.edit ?? "", all: v.all ?? "" })} />}>
        {allUnits && !heat && <UnitLegend L={L} />}
        {heat ? <HeatPlanner d={d} L={L} rows={state.hrows} cols={state.hcols} dept={state.dept} q={q} />
          : nodes.length === 0 ? <p className="py-8 text-center text-mut">{t("lab.empty")}</p>
          : state.view === "columns" ? (state.start === "initiative" ? <Horizons d={d} L={L} nodes={nodes} onStart={(st) => set({ start: st })} scale={state.scale} onScale={(sc) => set({ scale: sc })} /> : <Columns d={d} L={L} nodes={nodes} start={state.start} krs={state.krs === "1"} tasks={state.tasks === "1"} onStart={(st) => set({ start: st })} />)
          : state.view === "outline" ? <><Outline L={L} nodes={nodes} />{L.canEdit && <div className="flex gap-2 pt-2">{addable(state.start, null).map((k) => <AddButton key={k} label={t(`plan.type.${k}`)} onClick={() => L.add(k, null)} />)}</div>}</>
          : state.view === "list" ? <List d={d} L={L} nodes={nodes} level={state.level} />
          : state.view === "kanban" ? <Kanban L={L} nodes={nodes} level={state.level} />
          : state.view === "timeline" ? <TimelineView d={d} L={L} nodes={nodes} />
          : <MapView d={d} L={L} nodes={nodes} />}
        {!heat && nodes.length === 0 && addable(state.start, null).map((k) => <AddButton key={k} label={t(`plan.type.${k}`)} onClick={() => L.add(k, null)} />)}
      </ContentBox>
    </>
  );
}

/** Name, inline-editable when allowed. */
function Name({ L, n, className }: { L: L; n: LabNode; className?: string }) {
  return L.may(n) ? <Editable value={n.name} label={L.t("lab.rename", { name: n.name })} onSave={(v) => L.rename(n, v)} className={cn("w-full", className)} /> : <span className={cn("block truncate px-1", className)} title={n.name}>{n.name}</span>;
}
const Dot = ({ s }: { s: string }) => <i aria-hidden className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: `var(--st-${({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as Record<string, string>)[s] ?? "ns"}-dot)` }} />;
const kindChip = (k: LabKind) => (k === "unit" ? null : <TypeChip k={KIT_KIND(k)} />);

/** One card in a column (Plan and Execute share it): status dot, name (double-click renames when Edit is on), a sub line, link count, owner; navy when selected. */
function ColCard({ L, n, sub, on, links = 0, late, renaming, setRenaming, onPick, draggable, onDragStart }: {
  L: L; n: LabNode; sub: string; on?: boolean; links?: number; late?: boolean; renaming: string | null; setRenaming: (k: string | null) => void;
  onPick?: () => void; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void;
}) {
  return (
    <div data-key={n.key} data-card={n.name} draggable={draggable} onDragStart={onDragStart}
      onClick={(e) => { if (fromControl(e)) return; if (onPick) onPick(); else if (n.kind !== "unit") L.open(`${n.kind}:${n.id}`); }}
      className={cn("group flex items-start gap-2 rounded-box border px-3 py-2.5 text-[14px] transition-colors", onPick ? "cursor-pointer" : draggable ? "cursor-grab" : "cursor-pointer", on ? "border-navy bg-navy text-white" : "border-bd-2 bg-white hover:border-bd")}
>
      <Dot s={n.status} />
      <span className="min-w-0 flex-1">
        {/* Click drills in (PV1); double-click renames when Edit is on. */}
        {renaming === n.key ? <Editable autoFocus value={n.name} label={L.t("lab.rename", { name: n.name })} onSave={(v) => L.rename(n, v)} onDone={() => setRenaming(null)} className="w-full font-medium text-ink" />
          : <span className="block px-1 font-semibold leading-snug" title={L.may(n) ? L.t("lab.dblRename") : n.name} onDoubleClick={L.may(n) ? () => setRenaming(n.key) : undefined}>{n.name}</span>}
        <span className={cn("block truncate px-1 text-[12.5px]", on ? "text-on-navy-2" : late ? "font-semibold text-[var(--st-off-tx)]" : "text-t2")}>{sub}</span>
      </span>
      {links > 0 && <span className={cn("flex items-center gap-0.5 text-[12px] font-bold", on ? "text-white" : "text-navy")} title={L.t("lab.linksN", { n: links })}><Icon name="link" size={13} />{links}</span>}
      {n.kind !== "unit" && n.kind !== "pillar" && <OwnerPick d={L.kit} value={n.ownerId} label={L.t("lab.owner", { name: n.name })} onSave={(id) => L.owner(n, id)} size={22} />}
      {n.kind === "unit" && <Person d={L.kit} id={n.ownerId} size={22} />}
      {on && <Icon name="chevron-right" size={16} />}
    </div>
  );
}

/** With All units on, a column's cards are boxed by unit (consecutive runs), each box headed by the unit's name in its colour. */
function UnitGroups({ L, items, render }: { L: L; items: LabNode[]; render: (n: LabNode) => React.ReactNode }) {
  if (!L.allUnits || !items.length || items[0]!.kind === "pillar" || items[0]!.kind === "unit") return <>{items.map(render)}</>;
  const runs: LabNode[][] = [];
  for (const n of items) { const last = runs[runs.length - 1]; if (last && last[0]!.unitId === n.unitId) last.push(n); else runs.push([n]); }
  return (
    <>
      {runs.map((r) => (
        <div key={`${r[0]!.unitId ?? "company"}-${r[0]!.key}`} data-unit-box={L.unitName(r[0]!.unitId)} className="flex flex-col gap-1.5 rounded-box border-2 p-1" style={{ borderColor: L.unitColor(r[0]!.unitId) }}>
          <UnitTag L={L} unitId={r[0]!.unitId} n={r.length} />
          {r.map(render)}
        </div>
      ))}
    </>
  );
}
/** A unit's name with its colour dot (and a count). */
function UnitTag({ L, unitId, n }: { L: L; unitId: string | null; n?: number }) {
  return <span className="flex items-center gap-1.5 px-1 text-[12px] font-bold uppercase tracking-[.06em] text-t2"><i aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: L.unitColor(unitId) }} />{L.unitName(unitId)}{n !== undefined && <span className="font-normal text-mut">{n}</span>}</span>;
}
/** The colour key above the view when All units is on. */
function UnitLegend({ L }: { L: L }) {
  return (
    <div data-testid="lab-legend" className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-btn bg-soft px-3 py-2">
      <span className="text-[12.5px] font-semibold text-t2">{L.t("lab.unitsKey")}</span>
      {[null, ...L.depts.map((u) => u.id)].map((u) => <UnitTag key={u ?? "company"} L={L} unitId={u} />)}
      <span className="text-[12.5px] text-t2">{L.t("lab.unitsKeyNote")}</span>
    </div>
  );
}

/** A column's header: icon, title, count, + (when Edit is on), and an optional second line. */
function ColHead({ icon, title, count, onAdd, addLabel, sub }: { icon: string; title: string; count: number; onAdd?: () => void; addLabel?: string; sub?: string }) {
  return (
    <header className="mb-1 flex flex-col gap-0.5">
      <span className="flex items-center gap-2">
        <span className="flex items-center gap-2 text-[15px] font-bold text-ink"><span className="text-navy"><Icon name={icon} size={17} /></span>{title}<span className="text-[13px] font-normal text-mut">{count}</span></span>
        {onAdd && <button type="button" aria-label={addLabel} onClick={onAdd} className="ml-auto grid h-7 w-7 place-items-center rounded-btn text-navy hover:bg-sel"><Icon name="plus" size={17} /></button>}
      </span>
      {sub && <span className="text-[12.5px] text-t2">{sub}</span>}
    </header>
  );
}

/** Key hints above the columns when Edit is on. */
function KeyHints({ L, keys }: { L: L; keys: readonly string[] }) {
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-t2" data-testid="lab-keys">
      {keys.map((k) => <span key={k} className="flex items-center gap-1.5"><kbd className="rounded border border-bd bg-white px-1.5 py-px font-sans text-[12px] text-ink">{L.t(`lab.key.${k}`)}</kbd>{L.t(`lab.key.${k}.do`)}</span>)}
    </p>
  );
}

const COL_ICON: Record<LabKind, string> = { pillar: "layers", unit: "layers", objective: "target", key_result: "chart-line", initiative: "play", task: "square-check" };
const CHAINS: Record<LabStart, LabKind[]> = {
  pillar: ["pillar", "objective", "key_result", "initiative", "task"],
  unit: ["unit", "objective", "key_result", "initiative", "task"],
  objective: ["objective", "key_result", "initiative", "task"],
  initiative: ["initiative", "task"],
};

/**
 * Columns (PV1 · choose the first column): the first column is what the view starts with (its header is the Start-with menu);
 * every next column follows the hierarchy — objectives, key results, initiatives, tasks. Click a card to drill in, + to add
 * (a small composer: name, owner, due, supports), type to rename. The selected objective's links to other strategies sit underneath.
 */
function Columns({ d, L, nodes, start, krs, tasks, onStart }: { d: P; L: L; nodes: LabNode[]; start: LabStart; krs: boolean; tasks: boolean; onStart: (s: LabStart) => void }) {
  const [sel, setSel] = useState<Partial<Record<LabKind, string>>>({});
  const [compose, setCompose] = useState<LabKind | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  // A new item is selected once it appears, so the next column (and its +) works under it.
  const [pending, setPending] = useState<{ k: LabKind; parent: string | null; name: string } | null>(null);
  useEffect(() => {
    if (!pending) return;
    const n = nodes.find((x) => x.kind === pending.k && x.parent === pending.parent && x.name === pending.name);
    if (!n) return;
    setPending(null);
    if (CHAINS[start].indexOf(pending.k) < CHAINS[start].length - 1 && pending.k !== "key_result") setSel((cur) => {
      const i = CHAINS[start].indexOf(pending.k);
      return { ...Object.fromEntries(Object.entries(cur).filter(([k]) => CHAINS[start].indexOf(k as LabKind) < i)), [pending.k]: n.key };
    });
  }, [nodes, pending, start]);
  const chain = CHAINS[start].filter((k) => (k !== "key_result" || krs) && (k !== "task" || tasks));
  // Each column's parent is the selected item of the column it hangs from: key results and initiatives both hang from the objective.
  const parentKind = (k: LabKind): LabKind | null => { const i = CHAINS[start].indexOf(k); if (i <= 0) return null; const p = CHAINS[start][i - 1]!; return p === "key_result" ? "objective" : p; };
  const picked: Partial<Record<LabKind, LabNode>> = {};
  const cols = chain.map((k) => {
    const pk = parentKind(k);
    const parent = pk ? picked[pk] ?? null : null;
    const items = pk ? (parent ? childrenOf(nodes, parent.key).filter((n) => n.kind === k) : []) : nodes.filter((n) => n.kind === k && n.parent === null);
    const cur = items.find((n) => n.key === sel[k]) ?? items.find((n) => childrenOf(nodes, n.key).length) ?? items[0];
    if (cur) picked[k] = cur;
    return { k, parent, items, cur, drill: k !== "task" && k !== "key_result" && chain.indexOf(k) < chain.length - 1 };
  });
  const obj = picked.objective;
  const objData = (id: string) => d.objectives.find((o) => o.id === id);
  const linkN = (id: string) => d.links.filter((l) => l.fromId === id || l.toId === id).length;
  const sub = (n: LabNode) => {
    if (n.kind === "unit") { const u = d.units.find((x) => x.id === n.id); return L.t("lab.unitSub", { n: childrenOf(nodes, n.key).length, s: u ? L.t(`ostr.state.${u.state}`) : "" }); }
    if (n.kind === "pillar") return `${n.progress ?? 0}% · ${L.t(`status.${n.status}`)}`;
    if (n.kind === "objective") { const o = objData(n.id); const up = o?.supportsId ? objData(o.supportsId)?.name : null; return up ? `↑ ${up}` : o?.unitId ? `↑ ${L.t("lab.notLinked")}` : d.pillars.find((p) => p.id === o?.pillarId)?.name ?? ""; }
    if (n.kind === "key_result") { const k = d.krs.find((x) => x.id === n.id); return k ? `${k.baseline} → ${k.target}${k.unitLabel} · ${k.progress}%` : ""; }
    if (n.kind === "initiative") return `${fmtDay(n.start)}${n.start ? " – " : ""}${fmtDay(n.due)} · ${L.t("sb.tasksN", { n: d.tasks.filter((x) => x.initiativeId === n.id).length })}`;
    return n.raw === "done" ? L.t("taskStatus.done") : n.due ? L.t("lab.dueOn", { d: fmtDay(n.due) }) : L.t("lab.noDate");
  };
  const canAdd = (k: LabKind, parent: LabNode | null) => L.canEdit && (parent ? addable(start, parent).includes(k) : addable(start, null).includes(k));
  const onKey = (k: LabKind, parent: LabNode | null) => (e: React.KeyboardEvent) => {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key.toLowerCase() === "n" && canAdd(k, parent)) { e.preventDefault(); setCompose(k); }
    if (e.altKey && e.key.toLowerCase() === "l" && obj && L.canEdit) { e.preventDefault(); setLink(obj.id); }
  };
  return (
    <div className="flex flex-col gap-3 pt-1">
      {L.canEdit && <KeyHints L={L} keys={["click", "dbl", "n", "enter", "link"]} />}
      <div className="flex overflow-x-auto rounded-box border border-bd" data-testid="lab-columns">
        {cols.map((c, i) => (
          <section key={c.k} data-col={c.k} tabIndex={-1} onKeyDown={onKey(c.k, c.parent)} aria-label={L.t(`lab.cols.${c.k}`)}
            className={cn("flex min-w-[220px] flex-1 flex-col gap-2 border-r border-bd p-3 outline-none last:border-r-0", i === 0 ? "bg-[var(--bg)]" : "bg-white")}>
            {i === 0 ? <header className="mb-1 flex items-center gap-2"><StartMenu L={L} start={start} count={c.items.length} onStart={onStart} />
                {canAdd(c.k, c.parent) && <button type="button" aria-label={L.t("lab.addIn", { what: L.t(`plan.type.${c.k}`) })} onClick={() => setCompose(c.k)} className="ml-auto grid h-7 w-7 place-items-center rounded-btn text-navy hover:bg-sel"><Icon name="plus" size={17} /></button>}</header>
              : <ColHead icon={COL_ICON[c.k]} title={L.t(`lab.cols.${c.k}`)} count={c.items.length} onAdd={canAdd(c.k, c.parent) ? () => setCompose(c.k) : undefined} addLabel={L.t("lab.addIn", { what: L.t(`plan.type.${c.k}`) })} />}
            <UnitGroups L={L} items={c.items} render={(n) => (
              <ColCard key={n.key} L={L} n={n} sub={sub(n)} on={c.drill && c.cur?.key === n.key} links={n.kind === "objective" ? linkN(n.id) : 0} renaming={renaming} setRenaming={setRenaming}
                onPick={c.drill ? () => setSel({ ...Object.fromEntries(chain.slice(0, i).map((k) => [k, picked[k]?.key])), [c.k]: n.key }) : undefined} />
            )} />
            {compose === c.k && <Composer d={d} L={L} kind={c.k} parent={c.parent} onClose={() => setCompose(null)} onSaved={(name) => setPending({ k: c.k, parent: c.parent?.key ?? null, name })} />}
            {canAdd(c.k, c.parent) && compose !== c.k && <AddButton label={L.t(`plan.type.${c.k}`)} onClick={() => setCompose(c.k)} />}
            {L.canEdit && i > 0 && !c.parent && <p className="m-0 px-1 text-[13px] text-t2">{L.t("lab.addParentFirst", { what: L.t(`plan.type.${parentKind(c.k) ?? "objective"}`) })}</p>}
          </section>
        ))}
      </div>
      {obj && <LinksStrip d={d} L={L} obj={obj} onLink={() => setLink(obj.id)} />}
      {link && <LinkModal d={d} from={link} onClose={() => setLink(null)} />}
    </div>
  );
}

/** The first column's header: the Start-with menu, each choice with the chain it leads to (PV1). */
function StartMenu({ L, start, count, onStart }: { L: L; start: LabStart; count: number; onStart: (s: LabStart) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="flex items-center gap-2 rounded-btn border border-ibd bg-white px-3 py-1.5 text-[15px] font-bold text-ink hover:border-navy" aria-label={L.t("lab.startWith")}>
        <span className="text-navy"><Icon name={COL_ICON[start]} size={17} /></span>{L.t(`lab.cols.${start}`)}<span className="text-[13px] font-normal text-mut">{count}</span><Icon name="chevron-down" size={15} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} className="z-50 w-[420px] rounded-box border border-bd bg-white p-2 shadow-box">
          <p className="kicker m-0 px-2 pb-1 pt-1.5">{L.t("lab.startMenu")}</p>
          {LAB_STARTS.map((s) => (
            <Popover.Close key={s} asChild>
              <button type="button" onClick={() => onStart(s)} data-start={s} className={cn("flex w-full items-start gap-2 rounded-btn px-2.5 py-2 text-left hover:bg-soft", s === start && "bg-[var(--sel)]")}>
                <span className="flex-1"><b className="block text-[15px] text-ink">{L.t(`lab.startName.${s}`)}</b><span className="text-[13px] text-t2">{L.t(`lab.chain.${s}`)}</span></span>
                {s === start && <span className="text-navy"><Icon name="check" size={16} /></span>}
              </button>
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** New item in a column: type the name, pick owner, due date and (for a unit objective) what it supports; Enter saves, Esc cancels. */
function Composer({ d, L, kind, parent, onClose, onSaved, initialDue }: { d: P; L: L; kind: LabKind; parent: LabNode | null; onClose: () => void; onSaved?: (name: string) => void; initialDue?: string | null }) {
  // With All units on, a new objective asks which unit it belongs to (the company by default).
  const pickUnit = kind === "objective" && L.allUnits && parent?.kind !== "unit";
  const [v, setV] = useState({ name: "", ownerId: "", due: initialDue ?? "", supportsId: "", unitId: "" });
  const [busy, setBusy] = useState(false);
  const unitObjective = kind === "objective" && (parent?.kind === "unit" || (pickUnit && !!v.unitId));
  const save = async () => {
    if (busy) return;
    const name = v.name.trim();
    if (!name) return onClose();
    setBusy(true);
    const r = await L.add(kind, parent, v.due || null, { name, ownerId: v.ownerId || null, supportsId: v.supportsId || null, ...(pickUnit ? { unitId: v.unitId || null } : {}) });
    setBusy(false);
    if (!r || r.ok) { onSaved?.(name); onClose(); }
  };
  const chip = "h-8 rounded-btn border border-bd bg-white px-2 text-[13px] text-t2";
  return (
    // Enter saves from any field (name, owner, due, unit), Esc cancels from any field; clicking away with an empty name closes it.
    <form data-testid="lab-composer" className="flex flex-col gap-2 rounded-box border-2 border-navy bg-white p-2.5"
      onSubmit={(e) => { e.preventDefault(); void save(); }}
      onKeyDownCapture={(e) => {
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); }
        if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "BUTTON") { e.preventDefault(); void save(); }
      }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node) && !v.name.trim()) onClose(); }}>
      <span className="text-[12px] font-semibold text-t2">{parent ? L.t("lab.addingUnder", { what: L.t(`plan.type.${kind}`), name: parent.name }) : L.t("lab.addingTop", { what: L.t(`plan.type.${kind}`) })}</span>
      <input autoFocus aria-label={L.t("lab.newName", { what: L.t(`plan.type.${kind}`) })} placeholder={L.t(`sb.new.${kind}`)} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })}
        className="w-full rounded border border-bd px-2 py-1 text-[14.5px] font-medium text-ink outline-none focus:border-navy" />
      <span className="flex flex-wrap items-center gap-1.5">
        {pickUnit && <select aria-label={L.t("lab.unit")} value={v.unitId} onChange={(e) => setV({ ...v, unitId: e.target.value })} className={chip}><option value="">{d.company.name}</option>{d.units.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</select>}
        <select aria-label={L.t("lab.col.owner")} value={v.ownerId} onChange={(e) => setV({ ...v, ownerId: e.target.value })} className={chip}><option value="">{L.t("lab.col.owner")}</option>{d.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        {kind !== "key_result" && kind !== "pillar" && <input type="date" aria-label={L.t("lab.col.due")} value={v.due ?? ""} onChange={(e) => setV({ ...v, due: e.target.value })} className={chip} />}
        {unitObjective && <select aria-label={L.t("lab.supports")} value={v.supportsId} onChange={(e) => setV({ ...v, supportsId: e.target.value })} className={cn(chip, "max-w-[160px]")}><option value="">{L.t("lab.supports")}</option>{d.objectives.filter((o) => !o.unitId).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>}
      </span>
      <span className="flex items-center justify-end gap-2">
        <span className="mr-auto flex items-center gap-1 text-[12px] text-mut"><Icon name="enter" size={13} />{L.t("lab.saveEsc")}</span>
        <Button type="button" onClick={onClose}>{L.t("common.cancel")}</Button>
        <Button type="submit" variant="primary" disabled={busy || !v.name.trim()}>{L.t("common.save")}</Button>
      </span>
    </form>
  );
}

/** Under the columns: the selected objective's place in the strategy — what it supports and its links to other units' strategies (PV1). */
function LinksStrip({ d, L, obj, onLink }: { d: P; L: L; obj: LabNode; onLink: () => void }) {
  const o = d.objectives.find((x) => x.id === obj.id);
  const byId = (id: string | null) => d.objectives.find((x) => x.id === id);
  let co = o; for (let i = 0; co?.unitId && i < 5; i++) co = byId(co.supportsId ?? null);
  const unitName = (u: string | null) => d.units.find((x) => x.id === u)?.name ?? d.company.name;
  const links = d.links.filter((l) => l.fromId === obj.id || l.toId === obj.id).map((l) => ({ ...l, other: byId(l.fromId === obj.id ? l.toId : l.fromId), out: l.fromId === obj.id })).filter((l) => l.other);
  const card = (key: string, kicker: string, name: string, sub: string, accent: boolean) => (
    <div key={key} data-link-card={name} className={cn("flex min-w-0 flex-col gap-0.5 rounded-box border border-bd bg-white px-3.5 py-3", accent && "border-l-4 border-l-navy")}>
      <span className={cn("text-[12px] font-bold uppercase tracking-[.08em]", accent ? "text-navy" : "text-[var(--st-on-tx)]")}>{kicker}</span>
      <b className="text-[14.5px] text-ink">{name}</b><span className="truncate text-[13px] text-t2">{sub}</span>
    </div>
  );
  return (
    <section aria-label={L.t("lab.linksOf", { name: obj.name })} data-testid="lab-links" className="flex flex-col gap-3 rounded-box border border-bd p-4">
      <span className="flex items-center gap-2"><span className="text-navy"><Icon name="link" size={17} /></span><b className="text-[16px]">{obj.name}</b><span className="text-[14px] text-t2">· {L.t("lab.linksToOthers")}</span>
        {L.canEdit && <button type="button" onClick={onLink} className="ml-auto flex items-center gap-1.5 rounded-btn border border-dashed border-ibd px-3 py-1.5 text-[14px] font-semibold text-navy hover:bg-sel"><Icon name="plus" size={15} />{L.t("lab.linkStrategy")}</button>}</span>
      <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
        {co && co.id !== o?.id && card("supports", L.t("lab.supportsCompany"), co.name, d.pillars.find((p) => p.id === co!.pillarId)?.name ?? "", true)}
        {links.map((l) => card(l.id, `${L.t(l.out ? `pl.kind.${l.kind}` : `pl.kindIn.${l.kind}`)} · ${unitName(l.other!.unitId)}`, l.other!.name, l.note, false))}
      </div>
      {!links.length && <p className="m-0 text-[13.5px] text-t2">{L.t("lab.noLinks")}</p>}
    </section>
  );
}

/** Start with an initiative: its tasks by horizon — next week, next 90 days, next 180 days, not scheduled (PV2). Drag to re-plan. */
function Horizons({ d, L, nodes, onStart, scale, onScale }: { d: P; L: L; nodes: LabNode[]; onStart: (s: LabStart) => void; scale: PlanScale; onScale: (s: PlanScale) => void }) {
  const inis = nodes.filter((n) => n.kind === "initiative");
  const [sel, setSel] = useState<string | null>(null);
  const [drag, setDrag] = useState<LabNode | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [compose, setCompose] = useState<string | null>(null);
  const ini = inis.find((n) => n.key === sel) ?? inis[0];
  const tasks = ini ? childrenOf(nodes, ini.key) : [];
  const today = d.today;
  const taskN = (id: string) => d.tasks.filter((x) => x.initiativeId === id).length;
  // Every task of the initiative has a column: overdue and later only show when they hold something.
  const cols = buckets(scale, today).filter((b) => !b.optional || tasks.some(b.has));
  const sub = (b: Bucket) => b.from && b.to ? `${fmtDay(b.from)} – ${fmtDay(b.to)}` : b.from ? L.t("lab.bs.after", { d: fmtDay(addDays(b.from, -1)) }) : L.t(`lab.bs.${b.key}`, { d: fmtDay(today) });
  const icon = (b: Bucket) => (b.key === "overdue" ? "flag" : b.key === "done" ? "check" : b.key === "nodate" || scale === "status" ? "circle" : "clock");
  const drop = (b: Bucket) => {
    setOver(null);
    const t = drag; setDrag(null);
    if (!t || !b.drop || !L.may(t) || b.has(t)) return;
    const patch: Record<string, unknown> = {};
    if (b.drop.due !== undefined) patch.due = b.drop.due;
    // A done task moved back onto a date opens again; a task moved to Done keeps its date.
    if (b.drop.status && (b.drop.status === "done" || t.raw === "done" || scale === "status")) patch.status = b.drop.status;
    L.ops.set("task", t.id, patch);
  };
  return (
    <div className="flex flex-col gap-3 pt-1">
      <div className="flex flex-wrap items-center gap-3">
        {L.canEdit && <KeyHints L={L} keys={["click", "dbl", "drag", "enter"]} />}
        <span className="ml-auto"><ScaleMenu L={L} scale={scale} onScale={onScale} /></span>
      </div>
      <div className="flex overflow-x-auto rounded-box border border-bd" data-testid="lab-horizons" data-scale={scale}>
        <section aria-label={L.t("lab.cols.initiative")} data-col="initiative" className="flex min-w-[200px] flex-[1.15] flex-col gap-2 border-r border-bd bg-[var(--bg)] p-2.5">
          <header className="mb-1 flex items-center gap-2"><StartMenu L={L} start="initiative" count={inis.length} onStart={onStart} /></header>
          <UnitGroups L={L} items={inis} render={(n) => (
            <ColCard key={n.key} L={L} n={n} on={ini?.key === n.key} renaming={renaming} setRenaming={setRenaming} onPick={() => setSel(n.key)}
              sub={`${n.progress ?? 0}% · ${fmtDay(n.start)}${n.start ? " – " : ""}${fmtDay(n.due)} · ${L.t("sb.tasksN", { n: taskN(n.id) })}`} />
          )} />
        </section>
        {cols.map((b) => {
          const list = tasks.filter(b.has);
          const canAdd = !!ini && L.canEdit && (scale === "status" ? b.key === "to_do" : !!b.drop && b.key !== "done");
          return (
            <section key={b.key} data-horizon={b.key} aria-label={L.t(`lab.b.${b.key}`)} className={cn("flex min-w-[138px] flex-1 flex-col gap-2 border-r border-bd bg-white p-2 last:border-r-0", over === b.key && b.drop && "bg-[var(--sel)]", b.key === "done" && "bg-[var(--bg)]")}
              onDragOver={(e) => { if (b.drop) { e.preventDefault(); setOver(b.key); } }} onDragLeave={() => setOver(null)} onDrop={() => drop(b)}>
              <ColHead icon={icon(b)} title={L.t(`lab.b.${b.key}`)} count={list.length} sub={scale === "status" ? undefined : sub(b)}
                onAdd={canAdd ? () => setCompose(b.key) : undefined} addLabel={L.t("lab.addIn", { what: L.t("plan.type.task") })} />
              {list.map((x) => (
                <ColCard key={x.key} L={L} n={x} renaming={renaming} setRenaming={setRenaming} late={x.raw !== "done" && !!x.due && x.due < today}
                  sub={x.raw === "done" ? L.t("taskStatus.done") : x.due ? L.t("lab.dueOn", { d: fmtDay(x.due) }) : L.t("lab.noDate")}
                  draggable={L.may(x)} onDragStart={(e) => { e.dataTransfer.setData("text/plain", x.key); setDrag(x); }} />
              ))}
              {compose === b.key && ini && <Composer d={d} L={L} kind="task" parent={ini} initialDue={b.drop?.due ?? null} onClose={() => setCompose(null)} />}
              {canAdd && compose !== b.key && <AddButton label={L.t("plan.type.task")} onClick={() => setCompose(b.key)} />}
            </section>
          );
        })}
      </div>
      <Who d={d} L={L} tasks={tasks.filter((x) => x.raw !== "done")} cols={cols.filter((b) => b.key !== "done" && b.key !== "nodate" && b.key !== "later")} />
    </div>
  );
}

/** What the task planner's columns show: Week · 90 · 180 days, Weeks, 30 days, Quarters or Status — like the Start-with menu. */
function ScaleMenu({ L, scale, onScale }: { L: L; scale: PlanScale; onScale: (s: PlanScale) => void }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="flex items-center gap-2 rounded-btn border border-ibd bg-white px-3 py-1.5 text-[14.5px] font-bold text-ink hover:border-navy" aria-label={L.t("lab.scale")}>
        <span className="text-navy"><Icon name="clock" size={16} /></span><span className="font-normal text-t2">{L.t("lab.scale")}</span>{L.t(`lab.scale.${scale}`)}<Icon name="chevron-down" size={15} />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} className="z-50 w-[440px] rounded-box border border-bd bg-white p-2 shadow-box">
          <p className="kicker m-0 px-2 pb-1 pt-1.5">{L.t("lab.scaleMenu")}</p>
          {PLAN_SCALES.map((sc) => (
            <Popover.Close key={sc} asChild>
              <button type="button" onClick={() => onScale(sc)} data-scale={sc} className={cn("flex w-full items-start gap-2 rounded-btn px-2.5 py-2 text-left hover:bg-soft", sc === scale && "bg-[var(--sel)]")}>
                <span className="flex-1"><b className="block text-[15px] text-ink">{L.t(`lab.scale.${sc}`)}</b><span className="text-[13px] text-t2">{L.t(`lab.scaleCols.${sc}`)}</span></span>
                {sc === scale && <span className="text-navy"><Icon name="check" size={16} /></span>}
              </button>
            </Popover.Close>
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** PV2: who is doing the initiative's open tasks, per column (three or more in one column is marked). */
function Who({ d, L, tasks, cols: buckets_ }: { d: P; L: L; tasks: LabNode[]; cols: Bucket[] }) {
  const people = d.people.filter((p) => tasks.some((x) => x.ownerId === p.id));
  const cols: Column<(typeof people)[number]>[] = [
    { key: "who", header: L.t("lab.col.owner"), cell: (p) => <span className="flex items-center gap-2"><Person d={L.kit} id={p.id} size={20} />{p.name}</span> },
    ...buckets_.map((b) => ({ key: b.key, header: L.t(`lab.b.${b.key}`), width: "130px", align: "right" as const, cell: (p: (typeof people)[number]) => { const n = tasks.filter((x) => x.ownerId === p.id && b.has(x)).length; return <span className={cn("tabular-nums", n >= 3 && "font-bold text-[var(--st-off-tx)]")}>{n}</span>; } })),
  ];
  return people.length ? (
    <section aria-label={L.t("lab.who")} data-testid="lab-who" className="mt-3 rounded-box border border-bd p-3">
      <span className="kicker">{L.t("lab.who")}</span><span className="ml-2 text-[12.5px] text-t2">{L.t("lab.whoSub")}</span>
      <DataTable label={L.t("lab.who")} columns={cols} rows={people} rowKey={(p) => p.id} />
    </section>
  ) : null;
}

/** Outline: the whole tree with owner, status, progress and due, everything editable. */
function Outline({ L, nodes }: { L: L; nodes: LabNode[] }) {
  const rows: OutlineNode[] = nodes.map((n) => ({
    id: n.key, parentId: n.parent, depth: n.depth, itemKey: n.kind === "unit" ? undefined : `${n.kind}:${n.id}`,
    label: <span className="flex min-w-0 items-center gap-1.5">{kindChip(n.kind)}<Name L={L} n={n} className={n.depth === 0 ? "font-semibold" : ""} />{L.allUnits && n.kind === "objective" && <UnitTag L={L} unitId={n.unitId} />}</span>,
    cells: [
      n.kind === "unit" || n.kind === "pillar" ? null : <OwnerPick key="o" d={L.kit} value={n.ownerId} label={L.t("lab.owner", { name: n.name })} onSave={(id) => L.owner(n, id)} />,
      <Pill key="s" s={n.status} />, n.progress == null ? "" : `${n.progress}%`,
      n.kind === "objective" || n.kind === "initiative" || n.kind === "task" ? <DateCell key="d" value={n.due} label={L.t("lab.due", { name: n.name })} disabled={!L.may(n)} onSave={(v) => L.dates(n, n.start, v)} /> : "",
    ],
    actions: L.canEdit ? <span className="flex items-center gap-1">{addable("pillar", n).map((k) => <button key={k} type="button" onClick={() => L.add(k, n)} className="rounded px-1.5 text-[12px] font-semibold text-navy hover:bg-sel">+ {L.t(`plan.type.${k}`)}</button>)}{n.kind !== "unit" && L.may(n) && <DeleteX k={KIT_KIND(n.kind)} id={n.id} name={n.name} />}</span> : undefined,
  }));
  return <OutlineTree nodes={rows} label={L.t("lab.view.outline")} headers={[L.t("lab.col.name"), L.t("lab.col.owner"), L.t("lab.col.status"), L.t("lab.col.progress"), L.t("lab.col.due")]} branches={{ label: L.t("lab.branches"), expand: L.t("lab.expand"), collapse: L.t("lab.collapse") }} />;
}

/** List: every item of one level in a flat, sortable table with its parent and unit. */
function List({ d, L, nodes, level }: { d: P; L: L; nodes: LabNode[]; level: string }) {
  const rows = nodes.filter((n) => n.kind === level);
  const by = new Map(nodes.map((n) => [n.key, n]));
  const unit = (n: LabNode) => d.units.find((u) => u.id === n.unitId)?.name ?? d.company.name;
  const cols: Column<LabNode>[] = [
    { key: "name", header: L.t("lab.col.name"), sort: (n) => n.name, cell: (n) => <span className="flex items-center gap-1.5">{kindChip(n.kind)}<Name L={L} n={n} /></span> },
    { key: "parent", header: L.t("lab.col.parent"), width: "240px", sort: (n) => by.get(n.parent ?? "")?.name ?? "", cell: (n) => <span className="truncate text-t2">{by.get(n.parent ?? "")?.name ?? "—"}</span> },
    { key: "unit", header: L.t("lab.col.unit"), width: "160px", sort: unit, cell: (n) => <span className="text-t2">{unit(n)}</span> },
    { key: "owner", header: L.t("lab.col.owner"), width: "70px", cell: (n) => <OwnerPick d={L.kit} value={n.ownerId} label={L.t("lab.owner", { name: n.name })} onSave={(id) => L.owner(n, id)} /> },
    { key: "status", header: L.t("lab.col.status"), width: "130px", sort: (n) => n.status, cell: (n) => <Pill s={n.status} /> },
    { key: "progress", header: L.t("lab.col.progress"), width: "90px", align: "right", sort: (n) => n.progress ?? -1, cell: (n) => (n.progress == null ? "" : `${n.progress}%`) },
    { key: "due", header: L.t("lab.col.due"), width: "130px", sort: (n) => n.due ?? "", cell: (n) => (n.kind === "key_result" ? <span className="text-mut">{fmtDay(n.due)}</span> : <DateCell value={n.due} label={L.t("lab.due", { name: n.name })} disabled={!L.may(n)} onSave={(v) => L.dates(n, n.start, v)} />) },
  ];
  return <DataTable label={L.t("lab.view.list")} columns={cols} rows={rows} rowKey={(n) => n.key} itemKey={(n) => `${n.kind}:${n.id}`} />;
}

/** Kanban: key results by status, initiatives by their own status, tasks by task status. Drag a card to change it. */
function Kanban({ L, nodes, level }: { L: L; nodes: LabNode[]; level: string }) {
  const lv = level === "objective" ? "initiative" : level;
  // An initiative's status is calculated from progress and dates; moving it elsewhere is an override and needs a reason (as in Plan).
  const [why, setWhy] = useState<{ n: LabNode; to: string; reason: string } | null>(null);
  const move = (n: LabNode, to: string) => {
    if (!L.may(n)) return;
    if (n.kind === "initiative" && to !== calculatedInitiativeStatus({ progress: n.progress ?? 0, start: n.start, due: n.due })) return setWhy({ n, to, reason: "" });
    L.ops.set(KIT_KIND(n.kind), n.id, { status: to });
  };
  const cards = nodes.filter((n) => n.kind === lv);
  const states: readonly string[] = lv === "task" ? TASK_STATUSES : lv === "initiative" ? INITIATIVE_STATUSES : STATUSES;
  const label = (s: string) => L.t(lv === "task" ? `taskStatus.${s}` : lv === "initiative" ? `iniStatus.${s}` : `status.${s}`);
  return (
    <>
    <KanbanBoard label={L.t("lab.view.kanban")} columns={states.map((s) => ({ value: s, label: label(s) }))} cards={cards} cardKey={(n) => n.key}
      column={(n) => (lv === "key_result" ? n.status : n.raw ?? "")} itemKey={(n) => `${n.kind}:${n.id}`}
      onMove={L.canEdit ? move : undefined}
      renderCard={(n) => (
        <span className="flex flex-col gap-1"><span className="flex items-center gap-1.5">{kindChip(n.kind)}<b className="text-[13.5px] leading-snug">{n.name}</b></span>{L.allUnits && <UnitTag L={L} unitId={n.unitId} />}
          <span className="flex items-center gap-1.5 text-[12px] text-mut"><OwnerPick d={L.kit} value={n.ownerId} label={L.t("lab.owner", { name: n.name })} onSave={(id) => L.owner(n, id)} size={18} />{n.progress != null && `${n.progress}%`}<span className="ml-auto">{fmtDay(n.due)}</span></span></span>
      )} />
    {why && (
      <Modal open onOpenChange={(o) => !o && setWhy(null)} title={L.t("lab.overrideTitle", { name: why.n.name, status: L.t(`iniStatus.${why.to}`) })}
        actions={<><Button onClick={() => setWhy(null)}>{L.t("common.cancel")}</Button><Button variant="primary" disabled={!why.reason.trim()} onClick={async () => { const r = await L.ops.set("initiative", why.n.id, { status: why.to, overrideReason: why.reason }); if (r.ok) setWhy(null); }}>{L.t("common.save")}</Button></>}>
        <p className="m-0 text-[14px] text-t2">{L.t("plan.err.overrideReason")}</p>
        <Field label={L.t("plan.f.overrideReason")}><TextInput autoFocus value={why.reason} onChange={(e) => setWhy({ ...why, reason: e.target.value })} /></Field>
      </Modal>
    )}
    </>
  );
}

/** Timeline: the tree against the calendar; drag a bar to move an initiative, task or objective. */
function TimelineView({ d, L, nodes }: { d: P; L: L; nodes: LabNode[] }) {
  const rows: TimelineRow[] = nodes.map((n) => ({
    id: n.key, depth: n.depth, label: <span className="flex min-w-0 items-center gap-1.5">{kindChip(n.kind)}<span className="truncate">{n.name}</span></span>,
    start: n.kind === "initiative" ? n.start : n.kind === "task" && n.due ? n.due : null, due: n.kind === "key_result" ? null : n.due, progress: n.progress ?? undefined, status: n.status,
    group: n.kind === "pillar" || n.kind === "unit", itemKey: n.kind === "unit" ? undefined : `${n.kind}:${n.id}`,
    marks: n.kind === "key_result" && n.due ? [{ date: n.due, label: n.name }] : undefined,
  }));
  return <Timeline rows={rows} label={L.t("lab.view.timeline")} today={d.today} onMove={!L.canEdit ? undefined : (key, start, due) => { const n = nodes.find((x) => x.key === key); if (n && L.may(n)) L.dates(n, start, due); }} />;
}

/** Map: the tree left to right as cards; fold any branch; the selected card's line stays bright. */
function MapView({ d, L, nodes }: { d: P; L: L; nodes: LabNode[] }) {
  const { selected } = useItem();
  const [shut, setShut] = useMapPref<Record<string, boolean>>("lab-map", "shut", Object.fromEntries(nodes.filter((n) => n.kind === "initiative").map((n) => [n.key, true])));
  const W = 230, H = 120;
  const isOpen = (k: string) => !shut[k];
  const tree = nodes.map((n) => ({ ...n, id: n.key, parentId: n.parent }));
  const { pos, width, height } = layoutTree(tree, isOpen, { w: W, h: H, gx: 56, gy: 16 });
  const by = new Map(nodes.map((n) => [n.key, n]));
  const sel = nodes.find((n) => `${n.kind}:${n.id}` === selected);
  const related = new Set<string>();
  if (sel) { for (let x: LabNode | undefined = sel; x; x = x.parent ? by.get(x.parent) : undefined) related.add(x.key); const down = (k: string) => nodes.filter((c) => c.parent === k).forEach((c) => { related.add(c.key); down(c.key); }); down(sel.key); }
  const shown = nodes.filter((n) => pos[n.key]);
  const edges: MapEdge[] = shown.filter((n) => n.parent && pos[n.parent]).map((n) => ({ id: n.key, x1: pos[n.parent!]!.x + W, y1: pos[n.parent!]!.y + H / 2, x2: pos[n.key]!.x, y2: pos[n.key]!.y + H / 2, elbow: true }));
  return (
    <MapCanvas mapKey="lab-map" width={width} height={height} initialZoom={0.75} label={L.t("lab.view.map")} onExpandAll={() => setShut({})} onCollapseAll={() => setShut(Object.fromEntries(nodes.filter((n) => n.depth === 0).map((n) => [n.key, true])))}>
      <MapEdges edges={edges} width={width} height={height} />
      {shown.map((n) => {
        const p = d.people.find((x) => x.id === n.ownerId);
        const kids = nodes.some((c) => c.parent === n.key);
        return (
          <MapNode key={n.key} dataKey={n.key} x={pos[n.key]!.x} y={pos[n.key]!.y} w={W} h={H} status={n.status} title={n.name} kicker={`${L.t(n.kind === "unit" ? "lab.start.unit" : `plan.type.${n.kind}`)}${L.allUnits && n.kind !== "pillar" && n.kind !== "unit" ? ` · ${L.unitName(n.unitId)}` : ""}`}
            sub={n.due ? fmtDay(n.due) : ""} progress={n.progress ?? undefined} ownerId={n.ownerId} people={p ? [p] : []} label={n.name}
            onOpen={() => n.kind !== "unit" && L.open(`${n.kind}:${n.id}`)} highlight={!!sel && sel.key === n.key} dim={!!sel && !related.has(n.key)}
            onToggle={kids ? () => setShut({ ...shut, [n.key]: isOpen(n.key) }) : undefined} open={isOpen(n.key)} toggleLabel={L.t(isOpen(n.key) ? "map.collapse" : "map.expand", { name: n.name })} />
        );
      })}
    </MapCanvas>
  );
}

/** Compare: two strategies side by side (the selected unit, or the company, and another unit), the company objectives they share, and the links between them. */
function Compare({ d, L, a, b, onClose }: { d: P; L: L; a: string; b: string; onClose: () => void }) {
  const name = (u: string) => d.units.find((x) => x.id === u)?.name ?? d.company.name;
  const objs = (u: string) => d.objectives.filter((o) => (u ? o.unitId === u : !o.unitId));
  const A = objs(a), B = objs(b);
  const company = (o: P["objectives"][number]) => { let x: P["objectives"][number] | undefined = o; for (let i = 0; x?.unitId && i < 5; i++) x = d.objectives.find((y) => y.id === x!.supportsId); return x && !x.unitId ? x : undefined; };
  const shared = d.objectives.filter((c) => !c.unitId && (a ? A.some((o) => company(o)?.id === c.id) : A.some((o) => o.id === c.id)) && B.some((o) => company(o)?.id === c.id));
  const links = d.links.filter((l) => (A.some((o) => o.id === l.fromId) && B.some((o) => o.id === l.toId)) || (B.some((o) => o.id === l.fromId) && A.some((o) => o.id === l.toId)));
  const linked = (id: string) => links.some((l) => l.fromId === id || l.toId === id);
  const side = (u: string, list: typeof A) => (
    <section className="flex min-w-0 flex-col gap-1.5" aria-label={name(u)}>
      <b className="text-[14.5px]">{name(u)} <span className="font-normal text-mut">{list.length}</span></b>
      {list.map((o) => (
        <button key={o.id} type="button" onClick={() => L.open(`objective:${o.id}`)} className={cn("flex items-start gap-1.5 rounded-btn border bg-white px-2 py-1.5 text-left text-[13px]", linked(o.id) ? "border-[var(--fw-okr,var(--navy))]" : "border-bd-2")}>
          <Dot s={o.status} /><span className="min-w-0 flex-1"><span className="block font-semibold">{o.name}</span><span className="text-[12px] text-mut">↑ {company(o)?.name ?? L.t("lab.notLinked")}</span></span>
          {linked(o.id) && <span className="text-[11.5px] font-bold text-navy">↔</span>}
        </button>
      ))}
    </section>
  );
  return (
    <ContentBox boxKey="lab-compare" title={L.t("lab.compareTitle", { a: name(a), b: name(b) })} sub={L.t("lab.compareSub", { s: shared.length, l: links.length })}
      actions={<button type="button" onClick={onClose} className="rounded-btn border border-bd px-3 py-1.5 text-[13.5px] font-semibold text-navy hover:bg-sel">{L.t("lab.closeCompare")}</button>}>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,.8fr)_minmax(0,1fr)] gap-5 pb-2" data-testid="lab-compare">
        {side(a, A)}
        <section className="flex flex-col gap-1.5" aria-label={L.t("lab.shared")}>
          <b className="text-center text-[12px] uppercase tracking-[.08em] text-navy">{L.t("lab.shared")}</b>
          {shared.length ? shared.map((c) => <span key={c.id} className="flex items-center justify-center gap-1.5 rounded-btn bg-[var(--chip-objective-bg)] px-2 py-1.5 text-center text-[13px] font-semibold"><Dot s={c.status} />{c.name}</span>) : <span className="text-center text-[13px] text-mut">{L.t("lab.noneShared")}</span>}
          {links.length > 0 && <b className="mt-2 text-center text-[12px] uppercase tracking-[.08em] text-navy">{L.t("lab.links")}</b>}
          {links.map((l) => { const f = d.objectives.find((o) => o.id === l.fromId), to = d.objectives.find((o) => o.id === l.toId); return <span key={l.id} className="rounded-btn border border-bd bg-white px-2 py-1.5 text-[12.5px]"><b>{f?.name}</b> <span className="text-navy">{L.t(`pl.kind.${l.kind}`)}</span> <b>{to?.name}</b></span>; })}
        </section>
        {side(b, B)}
      </div>
    </ContentBox>
  );
}

/**
 * Heat map (Lab): rows are pillars, objectives or initiatives; columns are departments, units or owners. Each cell lists the next
 * level down (objectives, initiatives or tasks), tinted by their worst status; an item opens in the drawer. With Edit on, a cell's
 * + adds there: an objective for that pillar and unit, an initiative under that unit's objective, a task for that initiative.
 */
function HeatPlanner({ d, L, rows: rowKind, cols: colKind, dept, q }: { d: P; L: L; rows: HeatRowKind; cols: HeatColKind; dept: string; q: string }) {
  const [sel, setSel] = useState<string | null>(null);
  const g = heatGrid({ ...d, rootId: d.company.rootId ?? "", initiatives: d.initiatives.map((i) => ({ ...i, raw: i.raw })) }, { rows: rowKind, cols: colKind, dept, q });
  const item = HEAT_ITEM[rowKind];
  const unit = (id: string | null) => d.units.find((u) => u.id === id);
  const person = (id: string | null) => d.people.find((p) => p.id === id);
  const obj = (id: string | null) => d.objectives.find((o) => o.id === id);
  const topOf = (id: string): string | null => { let x = obj(id); for (let i = 0; x?.unitId && i < 8; i++) x = obj(x.supportsId); return x && !x.unitId ? x.id : null; };
  // What + adds in a cell, or nothing when there is no clear place for it.
  const adder = (r: (typeof g.rows)[number], c: (typeof g.cols)[number]) => {
    if (!L.canEdit) return undefined;
    const owner = c.personId;
    if (rowKind === "pillar") {
      if (colKind === "owner") return () => L.add("objective", { kind: "pillar", id: r.id } as LabNode, null, { ownerId: owner, unitId: null });
      return () => L.add("objective", { kind: "pillar", id: r.id } as LabNode, null, { unitId: c.unitId });
    }
    if (rowKind === "objective") {
      const target = c.unitId ? d.objectives.find((o) => o.unitId === c.unitId && topOf(o.id) === r.id) : colKind === "owner" || !c.unitId ? obj(r.id) : undefined;
      return target ? () => L.add("initiative", { kind: "objective", id: target.id } as LabNode, null, { ownerId: owner }) : undefined;
    }
    return () => L.add("task", { kind: "initiative", id: r.id } as LabNode, null, { ownerId: owner });
  };
  const head = (c: (typeof g.cols)[number]) => {
    if (c.personId) { const p = person(c.personId); return { name: p?.name ?? "", lead: c.personId, sub: unit(c.unitId)?.name ?? d.company.name }; }
    const u = unit(c.unitId);
    return u ? { name: u.name, lead: u.leadId, sub: L.t(`ostr.state.${u.state}`) } : { name: L.t("lab.company"), lead: d.company.leadId, sub: L.t("lab.heat.companyStrategy") };
  };
  const tone = (s: string) => ({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as Record<string, string>)[s] ?? "ns";
  return (
    <div className="flex flex-col gap-3 pt-2" data-testid="lab-heatmap">
      <HeatGrid units={g.cols.length} label={L.t("lab.view.heatmap")} template={`minmax(190px,1.1fr) repeat(${g.cols.length},minmax(128px,1fr))`}>
        <HeatRow kind="head">
          <HeatName><span className="rounded-full bg-[var(--sel)] px-2.5 py-0.5 text-[12px] font-bold uppercase tracking-[.08em] text-navy">{L.t(`lab.startName.${rowKind}`)}</span></HeatName>
          {g.cols.map((c) => { const h = head(c); return (
            <div key={c.key} role="columnheader" data-heat-col={h.name} className="flex min-w-0 flex-col gap-0.5 px-1">
              <b className="truncate text-[14px] text-ink" title={h.name}>{h.name}</b>
              <span className="flex items-center gap-1.5 truncate text-[12.5px] text-t2"><Person d={L.kit} id={h.lead ?? null} size={18} />{h.sub}</span>
            </div>); })}
        </HeatRow>
        {g.rows.map((r) => (
          <HeatRow key={r.id} name={r.name}>
            <HeatName>
              <span className="flex min-w-0 flex-col gap-1 border-l-4 py-1 pl-3" style={{ borderLeftColor: `var(--st-${tone(r.status)}-dot)` }}>
                <button type="button" onClick={() => L.open(`${rowKind}:${r.id}`)} className="text-left text-[14.5px] font-semibold leading-snug text-ink hover:text-navy">{r.name}</button>
                <span className="flex items-center gap-1.5 text-[12.5px] text-t2"><Person d={L.kit} id={r.ownerId} size={18} />{r.progress}% · <Pill s={r.status} /></span>
              </span>
            </HeatName>
            {g.cols.map((c) => {
              const items = r.cells[c.key] ?? [];
              const k = `${r.id}|${c.key}`;
              return (
                <HeatListCell key={c.key} status={cellStatus(items)} count={L.t(items.length === 1 ? `lab.heat.one.${item}` : `lab.heat.count.${item}`, { n: items.length })}
                  moreLabel={(n) => L.t("lab.heat.more", { n })} lessLabel={L.t("lab.heat.less")} selected={sel === k} onPick={() => setSel(sel === k ? null : k)}
                  items={items.map((x) => ({ id: x.id, name: x.name, status: x.status, onOpen: () => L.open(`${item}:${x.id}`) }))}
                  onAdd={adder(r, c)} addLabel={L.t(`plan.type.${item}`)} emptyLabel={L.t("lab.heat.empty")} />
              );
            })}
          </HeatRow>
        ))}
      </HeatGrid>
      {!g.rows.length && <p className="m-0 py-6 text-center text-mut">{L.t("lab.empty")}</p>}
      <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-t2" data-testid="lab-heat-legend">
        {(["completed", "on_track", "not_started", "at_risk", "off_track"] as const).map((s) => <span key={s} className="flex items-center gap-1.5"><i aria-hidden className="h-3 w-3 rounded-sm border" style={{ background: `var(--st-${tone(s)}-bg)`, borderColor: `var(--st-${tone(s)}-dot)` }} />{L.t(`status.${s}`)}</span>)}
        <span className="flex items-center gap-1.5"><i aria-hidden className="h-3 w-3 rounded-sm" style={{ background: "repeating-linear-gradient(135deg,var(--hatch-a) 0 3px,var(--hatch-b) 3px 6px)" }} />{L.t(L.canEdit ? "lab.heat.emptyFill" : "lab.heat.empty")}</span>
      </p>
    </div>
  );
}
