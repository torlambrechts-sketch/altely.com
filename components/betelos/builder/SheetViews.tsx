"use client";
import { useState } from "react";
import { useT } from "../Strings";
import { DataTable, type Column } from "../DataTable";
import { Select } from "../Field";
import { cn } from "../cn";
import { Editable, NumCell, DateCell, OwnerPick, TypeChip, Pill, DeleteX, useOps, useNewName, kids, taskTone, type D, type Kind } from "./kit";
import { STATUSES, TASK_STATUSES, type Status } from "@/lib/domain/enums";

/** Segmented tabs inside a builder view (sheet levels, show toggles). */
function Tabs<V extends string>({ value, options, onChange, label }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; label: string }) {
  return (
    <span role="tablist" aria-label={label} className="inline-flex gap-1 rounded-box bg-soft p-1">
      {options.map((o) => <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)} className={cn("rounded-btn px-3 py-1 text-[13.5px]", value === o.value ? "bg-white font-semibold text-navy shadow-box" : "text-t2")}>{o.label}</button>)}
    </span>
  );
}

type SRow = { key: string; k: Kind | "group" | "add"; id: string; name: string; depth: number; ownerId?: string | null; status?: Status; progress?: number; baseline?: number; current?: number; target?: number; unit?: string; start?: string | null; due?: string | null; parent?: Record<string, unknown>; addKind?: Kind; n?: number; taskStatus?: string };

/** The editable cells shared by both sheets. */
function useCells(d: D) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const ro = !d.canEdit;
  const name: Column<SRow>["cell"] = (r) => r.k === "add"
    ? <button type="button" onClick={() => ops.add(r.addKind!, { name: nn(r.addKind!), ...r.parent })} className="text-[13px] font-semibold text-navy hover:underline" style={{ marginLeft: r.depth * 20 }}>+ {r.name}</button>
    : r.k === "group" ? <span className="kicker" style={{ marginLeft: r.depth * 20 }}>{r.name}</span>
    : <span className="group flex min-w-0 items-center gap-1.5" style={{ paddingLeft: r.depth * 20 }} data-sheet={r.name}><TypeChip k={r.k} />
        <Editable value={r.name} disabled={ro} label={t("sb.nameOf", { name: r.name })} className="flex-1" onSave={(v) => (r.k === "kpi" ? ops.kpi(r.id, { name: v }) : ops.set(r.k as Kind, r.id, { name: v }))}
          onEnter={!ro && r.k !== "pillar" && r.k !== "kpi" ? () => ops.add(r.k as Kind, { name: nn(r.k as Kind), ...r.parent }) : undefined} />
        {!ro && r.k !== "kpi" && <DeleteX k={r.k} id={r.id} name={r.name} />}{r.n !== undefined && <span className="whitespace-nowrap text-[12px] text-t2">{t("sb.tasksN", { n: r.n })}</span>}</span>;
  const real = (r: SRow) => r.k !== "add" && r.k !== "group";
  const owner: Column<SRow>["cell"] = (r) => real(r) && <OwnerPick d={d} value={r.ownerId ?? null} label={t("sb.ownerOf", { name: r.name })} onSave={(v) => (r.k === "kpi" ? ops.kpi(r.id, { ownerId: v }) : ops.set(r.k as Kind, r.id, { ownerId: v }))} />;
  // eslint-disable-next-line react/display-name
  const num = (f: "baseline" | "current" | "target"): Column<SRow>["cell"] => (r) => {
    if (r.k === "key_result") return <NumCell value={r[f]!} disabled={ro} label={t(`sb.${f}Of`, { name: r.name })} onSave={(v) => ops.set("key_result", r.id, { [f]: v })} />;
    if (r.k === "kpi" && f !== "baseline") return <NumCell value={r[f]!} disabled={ro} label={t(`sb.${f}Of`, { name: r.name })} onSave={(v) => ops.kpi(r.id, { [f === "current" ? "value" : "target"]: v })} />;
    return real(r) ? <span className="text-mut">—</span> : null;
  };
  // eslint-disable-next-line react/display-name
  const date = (f: "start" | "due"): Column<SRow>["cell"] => (r) => (f === "start" ? r.k === "initiative" : ["objective", "initiative", "task"].includes(r.k))
    ? <DateCell value={r[f] ?? null} disabled={ro} label={t(`sb.${f}Of`, { name: r.name })} onSave={(v) => ops.set(r.k as Kind, r.id, { [f]: v })} /> : real(r) ? <span className="text-mut">—</span> : null;
  const status: Column<SRow>["cell"] = (r) => r.k === "key_result" && !ro
    ? <Select aria-label={t("sb.statusOf", { name: r.name })} className="h-8 text-[13px]" value={r.status!} options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} onChange={(v) => ops.set("key_result", r.id, { status: v })} />
    : r.k === "task" && !ro ? <Select aria-label={t("sb.statusOf", { name: r.name })} className="h-8 text-[13px]" value={r.taskStatus!} options={TASK_STATUSES.map((s) => ({ value: s, label: t(`taskStatus.${s}`) }))} onChange={(v) => ops.set("task", r.id, { status: v })} />
    : r.status ? <Pill s={r.status} /> : null;
  const progress: Column<SRow>["cell"] = (r) => r.progress !== undefined ? <span className="tabular-nums">{r.progress}%</span> : null;
  return { name, owner, num, date, status, progress, t };
}

/** SB06 · Sheet: one tab per level, rows grouped by parent, numbers typed straight into cells. */
export function SheetView({ d }: { d: D }) {
  const K = kids(d);
  const c = useCells(d);
  const ops = useOps();
  const t = c.t;
  const [tab, setTab] = useState<"objective" | "key_result" | "initiative" | "task">("key_result");
  const rows: SRow[] = [];
  if (tab === "objective") for (const p of d.pillars) {
    rows.push({ key: `g${p.id}`, k: "group", id: p.id, name: p.name, depth: 0 });
    for (const o of K.objs(p.id)) rows.push({ key: o.id, k: "objective", id: o.id, name: o.name, depth: 0, ownerId: o.ownerId, status: o.status, progress: o.progress, due: o.due, parent: { pillarId: p.id } });
    rows.push({ key: `a${p.id}`, k: "add", id: p.id, name: t("sb.addObjTo", { name: p.name }), depth: 0, addKind: "objective", parent: { pillarId: p.id } });
  } else for (const o of d.objectives) {
    if (tab === "task") {
      for (const i of K.inis(o.id)) {
        rows.push({ key: `g${i.id}`, k: "group", id: i.id, name: `${o.name} › ${i.name}`, depth: 0 });
        for (const x of K.tasks(i.id)) rows.push({ key: x.id, k: "task", id: x.id, name: x.name, depth: 0, ownerId: x.ownerId, status: taskTone(x.status), taskStatus: x.status, due: x.due, parent: { initiativeId: i.id } });
        rows.push({ key: `a${i.id}`, k: "add", id: i.id, name: t("sb.addTaskTo", { name: i.name }), depth: 0, addKind: "task", parent: { initiativeId: i.id } });
      }
      continue;
    }
    rows.push({ key: `g${o.id}`, k: "group", id: o.id, name: o.name, depth: 0 });
    if (tab === "key_result") for (const k of K.krs(o.id)) rows.push({ key: k.id, k: "key_result", id: k.id, name: k.name, depth: 0, ownerId: k.ownerId, status: k.status, progress: k.progress, baseline: k.baseline, current: k.current, target: k.target, unit: k.unitLabel, parent: { objectiveId: o.id } });
    if (tab === "initiative") for (const i of K.inis(o.id)) rows.push({ key: i.id, k: "initiative", id: i.id, name: i.name, depth: 0, ownerId: i.ownerId, status: i.status, progress: i.progress, start: i.start, due: i.due, parent: { objectiveId: o.id } });
    rows.push({ key: `a${o.id}`, k: "add", id: o.id, name: t(tab === "key_result" ? "sb.addKrTo" : "sb.addIniTo", { name: o.name }), depth: 0, addKind: tab, parent: { objectiveId: o.id } });
  }
  const cols: Column<SRow>[] = [
    { key: "name", header: t(`sb.chipLong.${tab}`), cell: c.name },
    { key: "owner", header: t("sb.col.owner"), cell: c.owner, width: "70px" },
    ...(tab === "key_result" ? [
      { key: "unit", header: t("sb.col.unit"), cell: (r: SRow) => r.k === "key_result" ? <Editable value={r.unit || "—"} label={t("sb.unitOf", { name: r.name })} disabled={!d.canEdit} className="w-[60px]" onSave={(v) => ops.set("key_result", r.id, { unitLabel: v === "—" ? "" : v })} /> : null, width: "80px" },
      { key: "baseline", header: t("sb.col.baseline"), cell: c.num("baseline"), width: "90px", align: "right" as const },
      { key: "current", header: t("sb.col.current"), cell: c.num("current"), width: "90px", align: "right" as const },
      { key: "target", header: t("sb.col.target"), cell: c.num("target"), width: "90px", align: "right" as const },
    ] : []),
    ...(tab === "initiative" ? [{ key: "start", header: t("sb.col.start"), cell: c.date("start"), width: "140px" }] : []),
    ...(tab !== "key_result" ? [{ key: "due", header: t("sb.col.due"), cell: c.date("due"), width: "140px" }] : []),
    { key: "progress", header: t("sb.col.progress"), cell: c.progress, width: "90px", align: "right" },
    { key: "status", header: t("sb.col.status"), cell: c.status, width: "150px" },
  ];
  const n = { objective: d.objectives.length, key_result: d.krs.length, initiative: d.initiatives.length, task: d.tasks.length };
  return (
    <div data-testid="sb-sheet" className="flex flex-col gap-3 pt-3">
      <Tabs label={t("sb.levels")} value={tab} onChange={setTab} options={(["objective", "key_result", "initiative", "task"] as const).map((v) => ({ value: v, label: `${t(`sb.cols.${v}`)} ${n[v]}` }))} />
      <DataTable label={t("sb.view.sheet")} columns={cols} rows={rows} rowKey={(r) => r.key} />
      <p className="m-0 text-[12.5px] text-t2">{t("sb.sheetHint")}</p>
    </div>
  );
}

/** SB11 · Cascading sheet: pillar → objective → key results, KPIs and initiatives → tasks in one sheet, edited in place. */
export function CascadeView({ d }: { d: D }) {
  const K = kids(d);
  const c = useCells(d);
  const t = c.t;
  const ops = useOps();
  const [show, setShow] = useState<Record<"key_result" | "kpi" | "initiative" | "task", boolean>>({ key_result: true, kpi: true, initiative: true, task: true });
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [more, setMore] = useState<Set<string>>(new Set());
  const rows: SRow[] = [];
  for (const p of d.pillars) {
    rows.push({ key: p.id, k: "pillar", id: p.id, name: p.name, depth: 0, ownerId: p.ownerId, status: p.status, progress: p.progress });
    for (const o of K.objs(p.id)) {
      rows.push({ key: o.id, k: "objective", id: o.id, name: o.name, depth: 1, ownerId: o.ownerId, status: o.status, progress: o.progress, due: o.due, parent: { pillarId: p.id } });
      if (closed.has(o.id)) continue;
      if (show.key_result) {
        const ks = K.krs(o.id);
        rows.push({ key: `gk${o.id}`, k: "group", id: o.id, name: t("sb.secKr", { n: ks.length }), depth: 2 });
        for (const k of ks) rows.push({ key: k.id, k: "key_result", id: k.id, name: k.name, depth: 2, ownerId: k.ownerId, status: k.status, progress: k.progress, baseline: k.baseline, current: k.current, target: k.target, parent: { objectiveId: o.id } });
        rows.push({ key: `ak${o.id}`, k: "add", id: o.id, name: t("sb.chipLong.key_result"), depth: 2, addKind: "key_result", parent: { objectiveId: o.id } });
      }
      if (show.kpi) {
        const ks = K.kpis(o.id);
        rows.push({ key: `gp${o.id}`, k: "group", id: o.id, name: t("sb.secKpi", { n: ks.length }), depth: 2 });
        for (const k of ks) rows.push({ key: k.id, k: "kpi", id: k.id, name: k.name, depth: 2, ownerId: k.ownerId, status: k.status, current: k.value, target: k.target, progress: k.target ? Math.round((k.value / k.target) * 100) : 0 });
      }
      if (show.initiative) {
        const is = K.inis(o.id);
        rows.push({ key: `gi${o.id}`, k: "group", id: o.id, name: t("sb.secIni", { n: is.length }), depth: 2 });
        for (const i of is) {
          const ts = K.tasks(i.id);
          rows.push({ key: i.id, k: "initiative", id: i.id, name: i.name, depth: 2, ownerId: i.ownerId, status: i.status, progress: i.progress, start: i.start, due: i.due, n: ts.length, parent: { objectiveId: o.id } });
          if (show.task) {
            const vis = more.has(i.id) ? ts : ts.slice(0, 5);
            for (const x of vis) rows.push({ key: x.id, k: "task", id: x.id, name: x.name, depth: 3, ownerId: x.ownerId, status: taskTone(x.status), taskStatus: x.status, due: x.due, parent: { initiativeId: i.id } });
            if (ts.length > vis.length) rows.push({ key: `m${i.id}`, k: "group", id: i.id, name: "", depth: 3, n: ts.length - vis.length });
            rows.push({ key: `at${i.id}`, k: "add", id: i.id, name: t("sb.chipLong.task"), depth: 3, addKind: "task", parent: { initiativeId: i.id } });
          }
        }
        rows.push({ key: `ai${o.id}`, k: "add", id: o.id, name: t("sb.chipLong.initiative"), depth: 2, addKind: "initiative", parent: { objectiveId: o.id } });
      }
    }
    rows.push({ key: `ao${p.id}`, k: "add", id: p.id, name: t("sb.chipLong.objective"), depth: 1, addKind: "objective", parent: { pillarId: p.id } });
  }
  const name: Column<SRow>["cell"] = (r) => {
    if (r.k === "group" && r.key.startsWith("m")) return <button type="button" onClick={() => setMore(new Set(more).add(r.id))} className="text-[13px] text-navy hover:underline" style={{ marginLeft: r.depth * 20 }}>{t("sb.showMore", { n: r.n! })}</button>;
    if (r.k === "objective") return <span className="flex items-center gap-1"><button type="button" aria-label={t(closed.has(r.id) ? "sb.expand" : "sb.collapse", { name: r.name })} onClick={() => { const n = new Set(closed); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); setClosed(n); }} className="w-4 text-[11px] text-navy" style={{ marginLeft: 20 }}>{closed.has(r.id) ? "▸" : "▾"}</button>{c.name({ ...r, depth: 0 })}</span>;
    return c.name(r);
  };
  const cols: Column<SRow>[] = [
    { key: "name", header: t("sb.col.name"), cell: name },
    { key: "owner", header: t("sb.col.owner"), cell: c.owner, width: "60px" },
    { key: "baseline", header: t("sb.col.baseline"), cell: c.num("baseline"), width: "84px", align: "right" },
    { key: "current", header: t("sb.col.current"), cell: c.num("current"), width: "84px", align: "right" },
    { key: "target", header: t("sb.col.target"), cell: c.num("target"), width: "84px", align: "right" },
    { key: "start", header: t("sb.col.start"), cell: c.date("start"), width: "136px" },
    { key: "due", header: t("sb.col.due"), cell: c.date("due"), width: "136px" },
    { key: "progress", header: t("sb.col.progress"), cell: c.progress, width: "70px", align: "right" },
    { key: "status", header: t("sb.col.status"), cell: c.status, width: "140px" },
  ];
  const unlinked = d.kpis.filter((k) => !k.objectiveId);
  return (
    <div data-testid="sb-cascade" className="flex flex-col gap-3 pt-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="kicker">{t("sb.show")}</span>
        {(["key_result", "kpi", "initiative", "task"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1.5 text-[13.5px]"><input type="checkbox" checked={show[k]} onChange={(e) => setShow({ ...show, [k]: e.target.checked })} /><TypeChip k={k} />{t(`sb.cols.${k}`)}</label>))}
        <button type="button" onClick={() => setClosed(new Set())} className="ml-auto text-[13px] font-semibold text-navy hover:underline">{t("sb.expandAll")}</button>
        <button type="button" onClick={() => setClosed(new Set(d.objectives.map((o) => o.id)))} className="text-[13px] font-semibold text-navy hover:underline">{t("sb.collapseAll")}</button>
      </div>
      <DataTable label={t("sb.view.cascade")} columns={cols} rows={rows} rowKey={(r) => r.key} />
      {d.canEdit && unlinked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[13.5px]"><span className="kicker">{t("sb.linkKpi")}</span>
          {unlinked.slice(0, 6).map((k) => <span key={k.id} className="flex items-center gap-1"><TypeChip k="kpi" />{k.name}
            <Select aria-label={t("sb.linkKpiTo", { name: k.name })} className="h-8 max-w-[220px] text-[13px]" value="" placeholder={t("sb.pickObjective")} options={d.objectives.map((o) => ({ value: o.id, label: o.name }))} onChange={(v) => v && ops.kpi(k.id, { objectiveId: v })} /></span>)}
        </div>
      )}
    </div>
  );
}
