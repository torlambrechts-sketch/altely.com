"use client";
import { useState } from "react";
import { useT } from "../Strings";
import { Timeline, type TimelineRow } from "../Timeline";
import { cn } from "../cn";
import { Editable, OwnerPick, Person, TypeChip, Pill, DeleteX, useOps, useNewName, kids, taskTone, type D, type Kind } from "./kit";

/** A small editable card (story map, canvas). */
function Note({ d, k, id, name, ownerId, draggable, onDragStart, sub }: { d: D; k: Kind; id: string; name: string; ownerId: string | null; draggable?: boolean; onDragStart?: (e: React.DragEvent) => void; sub?: React.ReactNode }) {
  const t = useT();
  const ops = useOps();
  return (
    <div data-note={name} draggable={draggable && d.canEdit} onDragStart={onDragStart} className={cn("group flex flex-col gap-0.5 rounded-btn border border-bd bg-white px-2 py-1.5 text-[13px] shadow-box", draggable && d.canEdit && "cursor-grab")}>
      <span className="flex items-start gap-1"><Editable multiline value={name} label={t("sb.nameOf", { name })} disabled={!d.canEdit} className="flex-1 text-[13px] leading-snug" onSave={(v) => ops.set(k, id, { name: v })} />
        {d.canEdit && <DeleteX k={k} id={id} name={name} />}</span>
      <span className="flex items-center gap-1.5">{k === "task" ? <Person d={d} id={ownerId} size={18} /> : <OwnerPick d={d} value={ownerId} size={18} label={t("sb.ownerOf", { name })} onSave={(v) => ops.set(k, id, { ownerId: v })} />}{sub}</span>
    </div>
  );
}

/** SB03 · Story map: every company objective as a column under its pillar; key results, initiatives and tasks (now / done) as bands below. */
export function StoryMapView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const K = kids(d);
  const cols = d.pillars.flatMap((p) => K.objs(p.id).map((o) => ({ p, o })));
  const [over, setOver] = useState<string | null>(null);
  const bands = ["key_result", "initiative", "now", "done"] as const;
  const cell = (o: (typeof cols)[number]["o"], b: (typeof bands)[number]) => {
    const inis = K.inis(o.id);
    if (b === "key_result") return { items: K.krs(o.id).map((k) => <Note key={k.id} d={d} k="key_result" id={k.id} name={k.name} ownerId={k.ownerId} sub={<Pill s={k.status} pct={k.progress} />} />), add: () => ops.add("key_result", { name: nn("key_result"), objectiveId: o.id }) };
    if (b === "initiative") return { items: inis.map((i) => <Note key={i.id} d={d} k="initiative" id={i.id} name={i.name} ownerId={i.ownerId} sub={<Pill s={i.status} pct={i.progress} />} />), add: () => ops.add("initiative", { name: nn("initiative"), objectiveId: o.id }) };
    const ts = inis.flatMap((i) => K.tasks(i.id)).filter((x) => (b === "done") === (x.status === "done"));
    return {
      items: ts.map((x) => <Note key={x.id} d={d} k="task" id={x.id} name={x.name} ownerId={x.ownerId} draggable onDragStart={(e) => e.dataTransfer.setData("text/task", x.id)} />),
      add: inis[0] ? () => ops.add("task", { name: nn("task"), initiativeId: inis[0]!.id, status: b === "done" ? "done" : "to_do" }) : undefined,
    };
  };
  return (
    <div data-testid="sb-storymap" className="overflow-x-auto pt-3">
      <div className="grid gap-x-2" style={{ gridTemplateColumns: `130px repeat(${cols.length}, minmax(170px, 1fr))` }}>
        <span />
        {d.pillars.map((p) => { const n = K.objs(p.id).length; return n ? <div key={p.id} className="flex items-center justify-between rounded-t-box bg-navy px-3 py-2 text-[13px] font-semibold text-white" style={{ gridColumn: `span ${n}` }}><span>{p.name}</span><span>{p.progress}%</span></div> : null; })}
        <span className="kicker self-center py-2">{t("sb.band.objective")}</span>
        {cols.map(({ o }) => <div key={o.id} className="border-b border-bd py-2"><Note d={d} k="objective" id={o.id} name={o.name} ownerId={o.ownerId} sub={<Pill s={o.status} />} /></div>)}
        {bands.map((b) => (
          <div key={b} className="contents">
            <span className="kicker self-start py-3">{t(`sb.band.${b}`)}</span>
            {cols.map(({ o }) => {
              const c = cell(o, b); const key = `${o.id}-${b}`;
              const droppable = (b === "now" || b === "done") && d.canEdit;
              return (
                <div key={key} data-cell={key} className={cn("flex flex-col gap-1.5 border-b border-bd-2 py-2", over === key && "bg-[var(--sel)]")}
                  onDragOver={droppable ? (e) => { e.preventDefault(); setOver(key); } : undefined} onDragLeave={() => setOver(null)}
                  onDrop={droppable ? (e) => { setOver(null); const id = e.dataTransfer.getData("text/task"); if (id) ops.set("task", id, { status: b === "done" ? "done" : "to_do" }); } : undefined}>
                  {c.items}
                  {d.canEdit && c.add && <button type="button" aria-label={t("sb.addTo", { what: t(`sb.chipLong.${b === "now" || b === "done" ? "task" : b}`), name: o.name })} onClick={c.add} className="rounded-btn border border-dashed border-ibd py-0.5 text-[13px] text-navy hover:bg-soft">+</button>}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** SB04 · Mind map: the ambition in the centre, pillars and objectives as branches; one objective opened to its key results. */
export function MindMapView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const nn = useNewName();
  const K = kids(d);
  const [sel, setSel] = useState<{ k: Kind | "ambition"; id: string } | null>(null);
  const [open, setOpen] = useState<string | null>(d.objectives[0]?.id ?? null);
  const W = 1100, H = 680, cx = W / 2, cy = H / 2;
  const at = (deg: number, r: number) => ({ x: Math.max(100, Math.min(W - 100, cx + Math.cos((deg * Math.PI) / 180) * r * 1.35)), y: Math.max(30, Math.min(H - 30, cy + Math.sin((deg * Math.PI) / 180) * r * 0.82)) });
  type N = { k: Kind | "ambition"; id: string; name: string; x: number; y: number; px?: number; py?: number; ownerId?: string | null };
  const nodes: N[] = [{ k: "ambition", id: "ambition", name: d.vision, x: cx, y: cy }];
  d.pillars.forEach((p, i) => {
    const a = (i + 0.5) * (360 / Math.max(1, d.pillars.length)) - 90;
    const pp = at(a, 200);
    nodes.push({ k: "pillar", id: p.id, name: p.name, ...pp, px: cx, py: cy, ownerId: p.ownerId });
    const os = K.objs(p.id);
    os.forEach((o, j) => {
      const oa = a + (j - (os.length - 1) / 2) * 24;
      const op = at(oa, 330);
      nodes.push({ k: "objective", id: o.id, name: o.name, ...op, px: pp.x, py: pp.y, ownerId: o.ownerId });
      if (open === o.id) K.krs(o.id).forEach((k, n, all) => { const kp = at(oa + (n - (all.length - 1) / 2) * 11, 420); nodes.push({ k: "key_result", id: k.id, name: `${k.name} · ${k.progress}%`, ...kp, px: op.x, py: op.y, ownerId: k.ownerId }); });
    });
  });
  const cur = sel ? nodes.find((n) => n.k === sel.k && n.id === sel.id) : null;
  const childOf: Partial<Record<Kind | "ambition", Kind>> = { ambition: "pillar", pillar: "objective", objective: "key_result" };
  const addChild = (n: N) => { const k = childOf[n.k]; if (!k) return; ops.add(k, { name: nn(k), ...(k === "pillar" ? { description: "" } : k === "objective" ? { pillarId: n.id } : { objectiveId: n.id }) }); if (n.k === "objective") setOpen(n.id); };
  const parentOf = (n: N) => n.k === "objective" ? { pillarId: d.objectives.find((o) => o.id === n.id)?.pillarId } : n.k === "key_result" ? { objectiveId: d.krs.find((k) => k.id === n.id)?.objectiveId } : { description: "" };
  const addSibling = (n: N) => n.k !== "ambition" && ops.add(n.k, { name: nn(n.k), ...parentOf(n) });
  return (
    <div data-testid="sb-mindmap" className="flex flex-col gap-2 pt-3">
      <div className="flex items-center gap-2" role="toolbar" aria-label={t("sb.mindTools")}>
        <span className="text-[13px] text-t2">{cur ? <><b className="text-ink">{cur.name.slice(0, 60)}</b></> : t("sb.mindHint")}</span>
        {cur && d.canEdit && <>
          {childOf[cur.k] && <button type="button" onClick={() => addChild(cur)} className="ml-auto rounded-btn border border-ibd px-3 py-1 text-[13px] font-semibold text-navy hover:bg-soft">{t("sb.child")}</button>}
          {cur.k !== "ambition" && <button type="button" onClick={() => addSibling(cur)} className={cn("rounded-btn border border-ibd px-3 py-1 text-[13px] font-semibold text-navy hover:bg-soft", !childOf[cur.k] && "ml-auto")}>{t("sb.sibling")}</button>}
          {cur.k !== "ambition" && <DeleteX k={cur.k} id={cur.id} name={cur.name} />}
        </>}
      </div>
      <div className="relative overflow-hidden rounded-box border border-bd bg-[var(--bg)]" style={{ height: H }}>
        <svg aria-hidden width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0">
          {nodes.filter((n) => n.px !== undefined).map((n) => <path key={`${n.k}-${n.id}`} d={`M${n.px},${n.py} C${(n.px! + n.x) / 2},${n.py} ${(n.px! + n.x) / 2},${n.y} ${n.x},${n.y}`} fill="none" stroke="var(--bd)" strokeWidth={n.k === "pillar" ? 3 : 2} />)}
        </svg>
        {nodes.map((n) => {
          const on = sel?.k === n.k && sel.id === n.id;
          return (
            <div key={`${n.k}-${n.id}`} data-mind={n.k} data-name={n.name} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${(n.x / W) * 100}%`, top: n.y }}
              onKeyDown={(e) => { if (!d.canEdit || (e.target as HTMLElement).tagName === "TEXTAREA" || (e.target as HTMLElement).tagName === "INPUT") return; if (e.key === "Tab" && childOf[n.k]) { e.preventDefault(); addChild(n); } if (e.key === "Enter" && n.k !== "ambition") { e.preventDefault(); addSibling(n); } }}>
              {n.k === "ambition" ? (
                <div className={cn("flex w-[280px] flex-col gap-1 rounded-box bg-navy p-3 text-white", on && "ring-2 ring-white")} onClick={() => setSel({ k: "ambition", id: "ambition" })}>
                  <span className="text-[11px] font-bold uppercase tracking-[.08em] text-on-navy-2">{t("sb.ambition")}</span>
                  <Editable multiline rows={3} value={n.name} label={t("sb.ambition")} disabled={!d.canEdit} className="text-[14px] font-semibold text-white focus:text-ink" onSave={(v) => ops.vision(v)} />
                </div>
              ) : (
                <div className={cn("group flex max-w-[200px] items-center gap-1 rounded-full border bg-white px-2 py-1 text-[12.5px] shadow-box", n.k === "pillar" ? "border-navy font-semibold" : "border-bd", on && "ring-2 ring-navy")}>
                  <button type="button" aria-pressed={on} onClick={() => { setSel({ k: n.k, id: n.id }); if (n.k === "objective") setOpen(open === n.id ? null : n.id); }} className="shrink-0"><TypeChip k={n.k} /><span className="sr-only">{t("sb.select", { name: n.name })}</span></button>
                  {n.k === "key_result" ? <span className="truncate">{n.name}</span> : <Editable value={n.name} label={t("sb.nameOf", { name: n.name })} disabled={!d.canEdit} className="w-[150px] text-[12.5px]" onSave={(v) => ops.set(n.k as Kind, n.id, { name: v })} />}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** SB05 · Timeline: pillars, objectives, initiatives and tasks against the calendar; drag a bar to move it, its end to change the due date. */
export function TimelineView({ d }: { d: D }) {
  const t = useT();
  const ops = useOps();
  const K = kids(d);
  const kindOf = new Map<string, Kind>();
  const rows: TimelineRow[] = [];
  for (const p of d.pillars) {
    rows.push({ id: p.id, depth: 0, group: true, label: <span className="flex items-center gap-2 font-semibold"><TypeChip k="pillar" />{p.name}</span> });
    for (const o of K.objs(p.id)) {
      kindOf.set(o.id, "objective");
      rows.push({ id: o.id, depth: 1, itemKey: `objective:${o.id}`, label: <span className="flex items-center gap-2"><TypeChip k="objective" />{o.name}</span>, due: o.due, status: o.status, progress: o.progress, marks: o.due ? K.krs(o.id).map((k) => ({ date: o.due!, label: k.name })).slice(0, 1) : [] });
      for (const i of K.inis(o.id)) {
        kindOf.set(i.id, "initiative");
        rows.push({ id: i.id, depth: 2, itemKey: `initiative:${i.id}`, label: <span className="flex items-center gap-2"><TypeChip k="initiative" />{i.name}</span>, start: i.start, due: i.due, status: i.status, progress: i.progress });
        for (const x of K.tasks(i.id).filter((x) => x.due)) { kindOf.set(x.id, "task"); rows.push({ id: x.id, depth: 3, label: <span className="flex items-center gap-2 text-[13px]"><TypeChip k="task" />{x.name}</span>, due: x.due, status: taskTone(x.status) }); }
      }
    }
  }
  return (
    <div data-testid="sb-timeline" className="pt-3">
      <Timeline rows={rows} label={t("sb.view.timeline")} today={d.today} labelWidth={380}
        onMove={d.canEdit ? (id, start, due) => { const k = kindOf.get(id); if (k) ops.set(k, id, k === "initiative" ? { start, due } : { due }); } : undefined} />
      <p className="m-0 mt-2 text-[12.5px] text-t2">{t("sb.timelineHint")}</p>
    </div>
  );
}
