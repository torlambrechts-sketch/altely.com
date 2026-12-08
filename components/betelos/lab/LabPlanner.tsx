"use client";
import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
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
import { HORIZONS, LAB_STARTS, LAB_VIEWS, addable, buildTree, childrenOf, horizonDue, horizonOf, type Horizon, type LabKind, type LabNode, type LabStart, type LabView } from "@/lib/domain/lab";
import type { PlannerData } from "@/lib/db/planner";
import { LinksList } from "../planner/PlannerView";

type P = PlannerData;
const KIT_KIND = (k: LabKind): Kind => (k === "unit" ? "pillar" : k);

/** Shared helpers for every Lab view: people, editing rights, writes, opening an item. */
function useLab(d: P, unit = "") {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const ops = useOps();
  const { open, isSelected } = useItem();
  const canEdit = d.isAdmin || d.leadOf.length > 0;
  const kit = { people: d.people, canEdit } as never;
  const may = (n: LabNode) => n.kind !== "unit" && (d.isAdmin || n.ownerId === d.me || (!!n.unitId && d.leadOf.includes(n.unitId)));
  const rename = (n: LabNode, name: string) => n.kind !== "unit" && ops.set(KIT_KIND(n.kind), n.id, { name });
  const owner = (n: LabNode, ownerId: string | null) => n.kind !== "unit" && ops.set(KIT_KIND(n.kind), n.id, { ownerId });
  const dates = (n: LabNode, start: string | null, due: string | null) =>
    n.kind === "initiative" ? ops.set("initiative", n.id, { start, due }) : n.kind === "task" || n.kind === "objective" ? ops.set(n.kind, n.id, { due }) : undefined;
  /** Add a child (or a top-level item) with a default name; tasks can get a due date (the planner horizons). */
  const add = (kind: LabKind, parent: LabNode | null, due?: string | null) => {
    const name = t(`sb.new.${kind}`);
    if (kind === "pillar") return ops.add("pillar", { name });
    if (kind === "objective") {
      // A new objective lands where the view is looking: under the unit picked in "Unit" (or the unit column), in the pillar it was added under.
      // It always gets a pillar, so it is not filed as "run the business" (which the planner leaves out).
      const unitId = parent?.kind === "unit" ? parent.id : unit || null;
      const pillarId = parent?.kind === "pillar" ? parent.id : d.pillars[0]?.id ?? null;
      if (unitId) return run(() => addDeptObjective(slug, unitId, { name, pillarId, supportsId: null, ownerId: null }));
      return ops.add("objective", { name, pillarId });
    }
    if (kind === "key_result" && parent) return ops.add("key_result", { name, objectiveId: parent.id, baseline: 0, current: 0, target: 100, unitLabel: "%", status: "not_started" });
    if (kind === "initiative" && parent) return ops.add("initiative", { name, objectiveId: parent.id, status: "not_started", progress: 0 });
    if (kind === "task" && parent) return ops.add("task", { name, initiativeId: parent.id, due: due ?? null });
  };
  return { t, ops, open, isSelected, canEdit, kit, may, rename, owner, dates, add };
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
    unit: params.get("unit") ?? "", compare: params.get("compare") ?? "", level: params.get("level") ?? "initiative", krs: "1", tasks: "1",
  }));
  const [q, setQ] = useState("");
  const set = (patch: Partial<typeof state>) => {
    const next = { ...state, ...patch };
    setState(next);
    const u = new URLSearchParams(params.toString());
    for (const k of ["view", "start", "unit", "compare", "level"] as const) { if (next[k]) u.set(k, next[k]); else u.delete(k); }
    window.history.replaceState(null, "", `${path}?${u}`);
  };
  const L = useLab(d, state.unit);
  const nodes = buildTree({ ...d, rootId: d.company.rootId ?? "", objectives: d.objectives, initiatives: d.initiatives.map((i) => ({ ...i, raw: i.raw })) },
    { start: state.start, unitId: state.unit, krs: state.krs === "1", tasks: state.tasks === "1", q });
  const units = d.units.filter((u) => u.parentId === d.company.rootId || d.units.some((p) => p.id === u.parentId && p.parentId === d.company.rootId));
  const unitOpts = units.map((u) => ({ value: u.id, label: u.name }));
  const values: FilterValues = { start: state.start, unit: state.unit, compare: state.compare, level: state.level, krs: state.krs, tasks: state.tasks };
  const inline = [
    { key: "start", label: t("lab.startWith"), options: LAB_STARTS.map((s) => ({ value: s, label: t(`lab.start.${s}`) })) },
    { key: "unit", label: t("lab.unit"), all: state.start === "unit" ? t("lab.allDepartments") : t("lab.company"), options: unitOpts },
    ...(state.view === "list" || state.view === "kanban" ? [{ key: "level", label: t("lab.level"), options: (["objective", "key_result", "initiative", "task"] as const).filter((k) => state.view === "list" || k !== "objective").map((k) => ({ value: k, label: t(`plan.type.${k}`) })) }] : []),
  ];
  // Compare sits in the filter menu on the same line, so the line stays one row.
  const filters = [{ key: "compare", label: t("lab.compare"), options: unitOpts.filter((u) => u.value !== state.unit) }];
  const toggles = state.start === "initiative" ? [] : [{ key: "krs", label: t("lab.showKrs") }, { key: "tasks", label: t("lab.showTasks") }];
  return (
    <>
      {state.compare && d.units.some((u) => u.id === state.compare) && <Compare d={d} L={L} a={state.unit} b={state.compare} onClose={() => set({ compare: "" })} />}
      <ContentBox boxKey="lab-planner" title={t(`lab.view.${state.view}`)} sub={t(`lab.sub.${state.view === "columns" && state.start === "initiative" ? "horizons" : state.view}`)}
        actions={<ViewSwitch label={t("lab.views")} value={state.view} onChange={(v) => set({ view: v as LabView })} options={LAB_VIEWS.map((v) => ({ value: v, label: t(`lab.view.${v}`) }))} />}
        bar={<FilterBar filterSetId="lab" placeholder={t("lab.search")} q={q} onQ={setQ} inline={inline} filters={filters} toggles={toggles} values={values}
          onValues={(v) => set({ start: v.start as LabStart, unit: v.unit ?? "", compare: v.compare ?? "", level: v.level ?? state.level, krs: v.krs ?? "", tasks: v.tasks ?? "" })} />}>
        {nodes.length === 0 ? <p className="py-8 text-center text-mut">{t("lab.empty")}</p>
          : state.view === "columns" ? (state.start === "initiative" ? <Horizons d={d} L={L} nodes={nodes} /> : <Columns d={d} L={L} nodes={nodes} start={state.start} />)
          : state.view === "outline" ? <><Outline L={L} nodes={nodes} />{L.canEdit && <div className="flex gap-2 pt-2">{addable(state.start, null).map((k) => <AddButton key={k} label={t(`plan.type.${k}`)} onClick={() => L.add(k, null)} />)}</div>}</>
          : state.view === "list" ? <List d={d} L={L} nodes={nodes} level={state.level} />
          : state.view === "kanban" ? <Kanban L={L} nodes={nodes} level={state.level} />
          : state.view === "timeline" ? <TimelineView d={d} L={L} nodes={nodes} />
          : <MapView d={d} L={L} nodes={nodes} />}
        {nodes.length === 0 && addable(state.start, null).map((k) => <AddButton key={k} label={t(`plan.type.${k}`)} onClick={() => L.add(k, null)} />)}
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

/** Columns: pick in one column, its children fill the next (PV1). The first column is what the view starts with. */
function Columns({ d, L, nodes, start }: { d: P; L: L; nodes: LabNode[]; start: LabStart }) {
  const [path, setPath] = useState<string[]>([]);
  const cols: { parent: LabNode | null; items: LabNode[] }[] = [{ parent: null, items: childrenOf(nodes, null) }];
  for (let i = 0; i < 6; i++) {
    const sel = nodes.find((n) => n.key === path[i]) ?? cols[i]!.items.find((n) => childrenOf(nodes, n.key).length) ?? cols[i]!.items[0];
    if (!sel) break;
    const items = childrenOf(nodes, sel.key);
    if (!items.length && !addable(start, sel).length) break;
    cols.push({ parent: sel, items });
  }
  const selected = (i: number) => path[i] ?? cols[i + 1]?.parent?.key ?? cols[i]?.items[0]?.key;
  const pickAt = (i: number, n: LabNode) => { setPath([...path.slice(0, i).map((k, j) => k ?? selected(j)!), n.key]); if (n.kind !== "unit") L.open(`${n.kind}:${n.id}`); };
  // PV1: the selected objective's links to other strategies sit under the columns.
  const obj = cols.map((_, i) => nodes.find((n) => n.key === selected(i))).filter((n): n is LabNode => !!n && n.kind === "objective").pop();
  return (
    <>
    <div className="flex overflow-x-auto rounded-box border border-bd" data-testid="lab-columns">
      {cols.map((c, i) => (
        <section key={i} className={cn("flex w-[260px] min-w-[240px] flex-1 flex-col gap-1.5 border-r border-bd p-2.5 last:border-r-0", i % 2 ? "bg-white" : "bg-[var(--bg)]")} aria-label={c.parent?.name ?? L.t(`lab.start.${start}`)}>
          <div className="mb-1 flex items-center gap-2 text-[13px] font-bold text-t2">
            {i === 0 ? L.t(`lab.start.${start}`) : L.t(`lab.under`, { name: c.parent!.name })}<span className="font-normal text-mut">{c.items.length}</span>
          </div>
          {c.items.map((n) => {
            const on = selected(i) === n.key;
            return (
              <div key={n.key} data-key={n.key} onClick={(e) => { if (!fromControl(e)) pickAt(i, n); }}
                className={cn("group flex cursor-pointer items-start gap-1.5 rounded-btn border px-2 py-1.5 text-[13.5px]", on ? "border-navy bg-sel" : "border-bd-2 bg-white hover:border-bd")}>
                <Dot s={n.status} />
                <span className="min-w-0 flex-1"><Name L={L} n={n} className={on ? "font-semibold" : ""} />
                  <span className="flex items-center gap-1.5 px-1 text-[11.5px] text-mut">{kindChip(n.kind)}{n.progress != null && `${n.progress}%`}{n.due && ` · ${fmtDay(n.due)}`}{childrenOf(nodes, n.key).length > 0 && ` · ${childrenOf(nodes, n.key).length} ›`}</span></span>
                {n.kind !== "unit" && n.kind !== "pillar" && <OwnerPick d={L.kit} value={n.ownerId} label={L.t("lab.owner", { name: n.name })} onSave={(id) => L.owner(n, id)} size={20} />}
              </div>
            );
          })}
          {L.canEdit && addable(start, c.parent).map((k) => <AddButton key={k} label={L.t(`plan.type.${k}`)} onClick={() => L.add(k, c.parent)} />)}
        </section>
      ))}
    </div>
    {obj && (
      <section aria-label={L.t("lab.linksOf", { name: obj.name })} data-testid="lab-links" className="mt-3 flex flex-col gap-2 rounded-box border border-bd p-3">
        <span className="flex items-center gap-2">{kindChip("objective")}<b className="text-[14.5px]">{obj.name}</b><span className="text-[13px] text-t2">· {L.t("lab.linksToOthers")}</span></span>
        <LinksList d={d} objId={obj.id} />
      </section>
    )}
    </>
  );
}

/** Start with an initiative: its tasks by horizon — next week, next 90 days, next 180 days, not scheduled (PV2). Drag to re-plan. */
function Horizons({ d, L, nodes }: { d: P; L: L; nodes: LabNode[] }) {
  const inis = nodes.filter((n) => n.kind === "initiative");
  const [sel, setSel] = useState<string | null>(null);
  const [drag, setDrag] = useState<LabNode | null>(null);
  const ini = inis.find((n) => n.key === sel) ?? inis[0];
  const tasks = ini ? childrenOf(nodes, ini.key) : [];
  const today = d.today;
  return (
    <>
    <div className="grid grid-cols-[1.15fr_repeat(4,minmax(0,1fr))] overflow-hidden rounded-box border border-bd" data-testid="lab-horizons">
      <section className="flex flex-col gap-1.5 border-r border-bd bg-[var(--bg)] p-2.5" aria-label={L.t("plan.type.initiative")}>
        <div className="mb-1 text-[13px] font-bold text-t2">{L.t("lab.start.initiative")} <span className="font-normal text-mut">{inis.length}</span></div>
        {inis.map((n) => (
          <div key={n.key} data-key={n.key} onClick={(e) => { if (!fromControl(e)) { setSel(n.key); L.open(`initiative:${n.id}`); } }}
            className={cn("flex cursor-pointer items-start gap-1.5 rounded-btn border px-2 py-1.5 text-[13.5px]", ini?.key === n.key ? "border-navy bg-sel" : "border-bd-2 bg-white")}>
            <Dot s={n.status} /><span className="min-w-0 flex-1"><Name L={L} n={n} /><span className="block px-1 text-[11.5px] text-mut">{n.progress}% · {fmtDay(n.start)} – {fmtDay(n.due)}</span></span>
            <OwnerPick d={L.kit} value={n.ownerId} label={L.t("lab.owner", { name: n.name })} onSave={(id) => L.owner(n, id)} size={20} />
          </div>
        ))}
      </section>
      {HORIZONS.map((h: Horizon) => {
        const list = tasks.filter((x) => horizonOf(x.due, today) === h && x.raw !== "done");
        return (
          <section key={h} data-horizon={h} aria-label={L.t(`lab.h.${h}`)} className="flex flex-col gap-1.5 border-r border-bd p-2.5 last:border-r-0"
            onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag && L.may(drag) && horizonOf(drag.due, today) !== h) L.dates(drag, null, horizonDue(h, today)); setDrag(null); }}>
            <div className="text-[13px] font-bold text-t2">{L.t(`lab.h.${h}`)} <span className="font-normal text-mut">{list.length}</span></div>
            <div className="mb-1 text-[12px] text-mut">{L.t(`lab.hsub.${h}`)}</div>
            {list.map((x) => (
              <div key={x.key} data-key={x.key} draggable={L.may(x)} onDragStart={(e) => { e.dataTransfer.setData("text/plain", x.key); setDrag(x); }} onClick={(e) => { if (!fromControl(e)) L.open(`task:${x.id}`); }}
                className="cursor-grab rounded-btn border border-bd bg-white px-2 py-1.5 text-[13px] shadow-sm" style={{ borderLeft: `3px solid var(--st-${({ on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" } as Record<string, string>)[x.status]}-dot)` }}>
                <Name L={L} n={x} />
                <span className="flex items-center gap-1.5 px-1 text-[11.5px] text-mut"><OwnerPick d={L.kit} value={x.ownerId} label={L.t("lab.owner", { name: x.name })} onSave={(id) => L.owner(x, id)} size={18} />
                  <span className={cn("ml-auto", x.due && x.due < today && "font-bold text-[var(--st-off-tx)]")}>{x.due ? fmtDay(x.due) : L.t("lab.noDate")}</span></span>
              </div>
            ))}
            {ini && L.canEdit && <AddButton label={L.t("plan.type.task")} onClick={() => L.add("task", ini, horizonDue(h, today))} />}
          </section>
        );
      })}
    </div>
    <Who d={d} L={L} tasks={tasks.filter((x) => x.raw !== "done")} />
    </>
  );
}

/** PV2: who is doing the initiative's open tasks, per horizon (three or more in one horizon is marked). */
function Who({ d, L, tasks }: { d: P; L: L; tasks: LabNode[] }) {
  const hz = HORIZONS.filter((h) => h !== "later");
  const people = d.people.filter((p) => tasks.some((x) => x.ownerId === p.id));
  const cols: Column<(typeof people)[number]>[] = [
    { key: "who", header: L.t("lab.col.owner"), cell: (p) => <span className="flex items-center gap-2"><Person d={L.kit} id={p.id} size={20} />{p.name}</span> },
    ...hz.map((h) => ({ key: h, header: L.t(`lab.h.${h}`), width: "150px", align: "right" as const, cell: (p: (typeof people)[number]) => { const n = tasks.filter((x) => x.ownerId === p.id && horizonOf(x.due, d.today) === h).length; return <span className={cn("tabular-nums", n >= 3 && "font-bold text-[var(--st-off-tx)]")}>{n}</span>; } })),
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
    label: <span className="flex min-w-0 items-center gap-1.5">{kindChip(n.kind)}<Name L={L} n={n} className={n.depth === 0 ? "font-semibold" : ""} /></span>,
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
      onMove={move}
      renderCard={(n) => (
        <span className="flex flex-col gap-1"><span className="flex items-center gap-1.5">{kindChip(n.kind)}<b className="text-[13.5px] leading-snug">{n.name}</b></span>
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
  return <Timeline rows={rows} label={L.t("lab.view.timeline")} today={d.today} onMove={(key, start, due) => { const n = nodes.find((x) => x.key === key); if (n && L.may(n)) L.dates(n, start, due); }} />;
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
          <MapNode key={n.key} dataKey={n.key} x={pos[n.key]!.x} y={pos[n.key]!.y} w={W} h={H} status={n.status} title={n.name} kicker={L.t(n.kind === "unit" ? "lab.start.unit" : `plan.type.${n.kind}`)}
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

