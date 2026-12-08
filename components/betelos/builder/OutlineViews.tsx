"use client";
import { useState } from "react";
import { useT } from "../Strings";
import { cn } from "../cn";
import { Editable, OwnerPick, TypeChip, Pill, DeleteX, AddButton, DateCell, useOps, useNewName, kids, taskTone, type D, type Kind } from "./kit";
import type { Status } from "@/lib/domain/enums";

type Row = { k: Kind; id: string; name: string; ownerId: string | null; status: Status; progress?: number; due?: string | null; depth: number; sibling: Record<string, unknown>; childKind?: Kind; child?: Record<string, unknown> };

/** SB01 · Outliner: the whole plan as one indented outline; Enter adds a sibling, + adds a child; zoom into a pillar. */
export function OutlinerView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const K = kids(d);
  const [zoom, setZoom] = useState<string | null>(null);
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setClosed((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const rows: (Row | { add: Kind; depth: number; values: Record<string, unknown>; key: string })[] = [];
  for (const p of d.pillars.filter((x) => !zoom || x.id === zoom)) {
    rows.push({ k: "pillar", id: p.id, name: p.name, ownerId: p.ownerId, status: p.status, progress: p.progress, depth: 0, sibling: {} });
    if (closed.has(p.id)) continue;
    for (const o of K.objs(p.id)) {
      rows.push({ k: "objective", id: o.id, name: o.name, ownerId: o.ownerId, status: o.status, progress: o.progress, due: o.due, depth: 1, sibling: { pillarId: p.id } });
      if (closed.has(o.id)) continue;
      for (const k of K.krs(o.id)) rows.push({ k: "key_result", id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, progress: k.progress, depth: 2, sibling: { objectiveId: o.id } });
      rows.push({ add: "key_result", depth: 2, values: { objectiveId: o.id }, key: `kr-${o.id}` });
      for (const i of K.inis(o.id)) {
        rows.push({ k: "initiative", id: i.id, name: i.name, ownerId: i.ownerId, status: i.status, progress: i.progress, due: i.due, depth: 2, sibling: { objectiveId: o.id } });
        if (closed.has(i.id)) continue;
        for (const x of K.tasks(i.id)) rows.push({ k: "task", id: x.id, name: x.name, ownerId: x.ownerId, status: taskTone(x.status), due: x.due, depth: 3, sibling: { initiativeId: i.id } });
        rows.push({ add: "task", depth: 3, values: { initiativeId: i.id }, key: `t-${i.id}` });
      }
      rows.push({ add: "initiative", depth: 2, values: { objectiveId: o.id }, key: `i-${o.id}` });
    }
    rows.push({ add: "objective", depth: 1, values: { pillarId: p.id }, key: `o-${p.id}` });
  }
  const zp = d.pillars.find((p) => p.id === zoom);
  const hasKids = (r: Row) => r.k === "pillar" || r.k === "objective" || r.k === "initiative";
  return (
    <div data-testid="sb-outliner" className="flex flex-col gap-2 pt-3">
      <div className="flex items-center gap-2 text-[13.5px]">
        <button type="button" onClick={() => setZoom(null)} className={cn("font-semibold", zoom ? "text-navy hover:underline" : "text-ink")}>{t("sb.allPillars")}</button>
        {zp && <><span className="text-mut">›</span><b>{zp.name}</b></>}
        <span className="ml-auto text-[12.5px] text-t2">{t("sb.outlineKeys")}</span>
      </div>
      <div role="table" aria-label={t("sb.view.outliner")} className="text-[14px]">
        <div role="row" className="grid grid-cols-[minmax(0,1fr)_60px_150px_140px] border-b border-bd px-2 py-2">
          {["name", "owner", "status", "due"].map((h) => <span key={h} role="columnheader" className="kicker">{t(`sb.col.${h}`)}</span>)}
        </div>
        {rows.map((r) => "add" in r ? (
          d.canEdit && <div role="row" key={r.key} className="px-2 py-1" style={{ paddingLeft: 8 + r.depth * 24 + 22 }}><span role="cell"><button type="button" onClick={() => ops.add(r.add, { name: nn(r.add), ...r.values })} className="text-[13px] font-semibold text-navy hover:underline">+ {t(`sb.chipLong.${r.add}`)}</button></span></div>
        ) : (
          <div role="row" key={r.id} data-outline={r.name} className={cn("group grid grid-cols-[minmax(0,1fr)_60px_150px_140px] items-center border-b border-bd-2 px-2 py-1", r.k === "pillar" && "bg-soft font-semibold")}>
            <span role="cell" className="flex min-w-0 items-center gap-1.5" style={{ paddingLeft: r.depth * 24 }}>
              {hasKids(r) ? <button type="button" aria-label={t(closed.has(r.id) ? "sb.expand" : "sb.collapse", { name: r.name })} onClick={() => (r.k === "pillar" && !zoom ? setZoom(r.id) : toggle(r.id))} className="grid h-5 w-5 place-items-center rounded-full text-[11px] text-navy hover:bg-white">{closed.has(r.id) ? "▸" : "●"}</button> : <span className="w-5 text-center text-mut">·</span>}
              <TypeChip k={r.k} />
              <Editable value={r.name} label={t("sb.nameOf", { name: r.name })} disabled={!d.canEdit} className="flex-1" onSave={(v) => ops.set(r.k, r.id, { name: v })}
                onEnter={d.canEdit && r.k !== "pillar" ? () => ops.add(r.k, { name: nn(r.k), ...r.sibling }) : undefined} />
              {d.canEdit && <DeleteX k={r.k} id={r.id} name={r.name} />}
            </span>
            <span role="cell"><OwnerPick d={d} value={r.ownerId} label={t("sb.ownerOf", { name: r.name })} onSave={(v) => ops.set(r.k, r.id, { ownerId: v })} /></span>
            <span role="cell"><Pill s={r.status} pct={r.progress} /></span>
            <span role="cell">{r.k === "pillar" || r.k === "key_result" ? null : <DateCell value={r.due ?? null} label={t("sb.dueOf", { name: r.name })} disabled={!d.canEdit} onSave={(v) => ops.set(r.k, r.id, { due: v })} />}</span>
          </div>
        ))}
        {d.canEdit && !zoom && <div role="row" className="px-2 py-2"><span role="cell"><AddButton label={t("sb.chipLong.pillar")} onClick={() => ops.add("pillar", { name: nn("pillar"), description: "" })} /></span></div>}
      </div>
    </div>
  );
}

/** SB02 · Columns: pillars → objectives → key results and initiatives → tasks, side by side; pick in one column to fill the next. */
export function ColumnsView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const K = kids(d);
  const [sel, setSel] = useState<{ p?: string; o?: string; i?: string }>({});
  const p = sel.p ?? d.pillars[0]?.id;
  const objs = p ? K.objs(p) : [];
  const o = sel.o && objs.some((x) => x.id === sel.o) ? sel.o : objs[0]?.id;
  const inis = o ? K.inis(o) : [];
  const i = sel.i && inis.some((x) => x.id === sel.i) ? sel.i : inis[0]?.id;
  const cols: { k: Kind; items: { id: string; name: string; n?: number; meta?: string }[]; sel?: string; pick?: (id: string) => void; add?: Record<string, unknown> }[] = [
    { k: "pillar", items: d.pillars.map((x) => ({ id: x.id, name: x.name, n: K.objs(x.id).length })), sel: p, pick: (id) => setSel({ p: id }), add: { description: "" } },
    { k: "objective", items: objs.map((x) => ({ id: x.id, name: x.name, n: K.krs(x.id).length + K.inis(x.id).length })), sel: o, pick: (id) => setSel({ p, o: id }), add: p ? { pillarId: p } : undefined },
    { k: "key_result", items: o ? K.krs(o).map((x) => ({ id: x.id, name: x.name, meta: `${x.progress}%` })) : [], add: o ? { objectiveId: o } : undefined },
    { k: "initiative", items: inis.map((x) => ({ id: x.id, name: x.name, n: K.tasks(x.id).length })), sel: i, pick: (id) => setSel({ p, o, i: id }), add: o ? { objectiveId: o } : undefined },
    { k: "task", items: i ? K.tasks(i).map((x) => ({ id: x.id, name: x.name, meta: x.due ?? "" })) : [], add: i ? { initiativeId: i } : undefined },
  ];
  const path = [d.pillars.find((x) => x.id === p)?.name, objs.find((x) => x.id === o)?.name, inis.find((x) => x.id === i)?.name].filter(Boolean);
  return (
    <div data-testid="sb-columns" className="flex flex-col gap-2 pt-3">
      <div className="flex flex-wrap items-center gap-2 text-[13.5px]" aria-label={t("sb.path")}>{path.map((x, n) => <span key={n} className="flex items-center gap-2">{n > 0 && <span className="text-mut">›</span>}<b>{x}</b></span>)}</div>
      <div className="grid grid-cols-5 overflow-hidden rounded-box border border-bd">
        {cols.map((c) => (
          <section key={c.k} aria-label={t(`sb.cols.${c.k}`)} data-col={c.k} className="flex min-h-[420px] flex-col border-r border-bd last:border-r-0">
            <header className="flex items-center justify-between border-b border-bd bg-soft px-3 py-2"><span className="kicker">{t(`sb.cols.${c.k}`)}</span><span className="text-[12px] text-t2">{c.items.length}</span></header>
            <div className="flex flex-1 flex-col">
              {c.items.map((x) => (
                <div key={x.id} className={cn("group flex items-center gap-1 border-b border-bd-2 px-2 py-1.5 text-[13.5px]", c.sel === x.id && "bg-[var(--sel)]")}>
                  <Editable value={x.name} label={t("sb.nameOf", { name: x.name })} disabled={!d.canEdit} className="flex-1" onSave={(v) => ops.set(c.k, x.id, { name: v })} />
                  {d.canEdit && <DeleteX k={c.k} id={x.id} name={x.name} />}
                  {x.meta && <span className="text-[12px] text-t2">{x.meta}</span>}
                  {c.pick && <button type="button" aria-pressed={c.sel === x.id} onClick={() => c.pick!(x.id)} className="flex items-center gap-1 rounded px-1 text-[12px] text-t2 hover:bg-white">{x.n}<span className="text-navy" aria-hidden>›</span><span className="sr-only">{t("sb.open", { name: x.name })}</span></button>}
                </div>
              ))}
              {d.canEdit && c.add && <AddButton className="m-2" label={t(`sb.chipLong.${c.k}`)} onClick={() => ops.add(c.k, { name: nn(c.k), ...c.add })} />}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
