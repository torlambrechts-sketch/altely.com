"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { DataTable, type Column } from "../DataTable";
import { Modal } from "../Modal";
import { Button } from "../Button";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { Editable, OwnerPick, Person, TypeChip, Pill, DeleteX, AddButton, DateCell, useOps, fmtDay, type Kind } from "../builder/kit";
import { addDeptObjective } from "@/lib/db/deptActions";
import { checkInItem } from "@/lib/db/strategyActions";
import { deleteLink, linkStrategies, updateLink } from "@/lib/db/plannerActions";
import { LINK_KINDS, STATUSES, type LinkKind, type Status } from "@/lib/domain/enums";
import type { PlannerData } from "@/lib/db/planner";

type P = PlannerData;
type Obj = P["objectives"][number];
const PURPOSES = ["plan", "align", "execute", "review"] as const;
type Purpose = (typeof PURPOSES)[number];
const STARTS: Record<Purpose, string[]> = {
  plan: ["pillar", "department", "objective", "key_result", "initiative", "kpi", "owner"],
  align: ["objective", "department"],
  execute: ["initiative"],
  review: ["objective"],
};
const DAY = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const daysTo = (iso: string, from: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / DAY);

/** Helpers over the planner data: who may edit, names, the company objective an objective serves. */
function useP(d: P) {
  const may = (o: { ownerId: string | null; unitId?: string | null }) => d.isAdmin || o.ownerId === d.me || (!!o.unitId && d.leadOf.includes(o.unitId));
  const unit = (id: string | null) => d.units.find((u) => u.id === id);
  const unitName = (o: Obj) => unit(o.unitId)?.name ?? d.company.name;
  const obj = (id: string | null) => d.objectives.find((o) => o.id === id);
  const companyOf = (o: Obj): Obj | undefined => { let x: Obj | undefined = o; for (let i = 0; x && x.unitId && i < 5; i++) x = obj(x.supportsId); return x && !x.unitId ? x : undefined; };
  const linksOf = (id: string) => d.links.filter((l) => l.fromId === id || l.toId === id).map((l) => ({ ...l, other: obj(l.fromId === id ? l.toId : l.fromId)!, outgoing: l.fromId === id })).filter((l) => l.other);
  const kit = (o?: { ownerId: string | null; unitId?: string | null }) => ({ people: d.people, canEdit: o ? may(o) : d.isAdmin }) as never;
  return { may, unit, unitName, obj, companyOf, linksOf, kit };
}

/**
 * Strategy › Planner (artifact "Strategy planner · purpose views", PV1–PV5): pick a purpose — plan, align, execute, review — and where to start;
 * the view follows. URL: ?purpose= &start= &unit= &right= &obj=.
 */
export function PlannerView({ d }: { d: P }) {
  const t = useT();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const [q, setQ] = useState("");
  const [link, setLink] = useState<{ from?: string; fromUnit?: string; toUnit?: string } | null>(null);
  const purpose = (PURPOSES as readonly string[]).includes(params.get("purpose") ?? "") ? (params.get("purpose") as Purpose) : "plan";
  const start = STARTS[purpose].includes(params.get("start") ?? "") ? params.get("start")! : STARTS[purpose][purpose === "plan" ? 1 : 0]!;
  const depts = d.units.filter((u) => u.parentId === d.company.rootId);
  const mine = d.units.find((u) => d.leadOf.includes(u.id));
  // Default unit: all units when planning from a pillar, department, KPI or owner and in the task planner; otherwise your own unit.
  const unitId = params.get("unit") ?? ((purpose === "plan" && start !== "objective") || purpose === "execute" ? "" : mine?.id ?? depts[0]?.id ?? "");
  const right = params.get("right") ?? depts.find((u) => u.id !== unitId)?.id ?? "";
  const set = (patch: Record<string, string | null>) => { const n = new URLSearchParams(params); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k); } router.replace(`${path}?${n}`, { scroll: false }); };
  const inUnit = (o: Obj) => !unitId || o.unitId === unitId || (!o.unitId && unitId === d.company.rootId);
  const objs = d.objectives.filter(inUnit);
  const linked = (o: Obj) => d.links.some((l) => l.fromId === o.id || l.toId === o.id);
  const objId = params.get("obj") && d.objectives.some((o) => o.id === params.get("obj")) ? params.get("obj")! : (objs.find(linked) ?? objs[0] ?? d.objectives[0])?.id ?? "";
  const unitOpts = d.units.map((u) => ({ value: u.id, label: u.name }));
  const inline = [
    { key: "start", label: t("pl.startWith"), options: STARTS[purpose].map((s) => ({ value: s, label: t(`pl.start.${s}`) })) },
    ...(purpose === "align" && start === "department"
      ? [{ key: "unit", label: t("pl.left"), options: unitOpts }, { key: "right", label: t("pl.right"), options: unitOpts }]
      : purpose === "align"
        // Relationships: one objective picker over every strategy ("Unit · objective") instead of a unit and an objective select.
        ? [{ key: "obj", label: t("pl.objective"), options: d.objectives.map((o) => ({ value: o.id, label: `${d.units.find((u) => u.id === o.unitId)?.name ?? d.company.name} · ${o.name}` })) }]
        : [{ key: "unit", label: t("pl.unit"), all: t("pl.allUnits"), options: unitOpts }]),
  ];
  const view = purpose === "review" ? "review" : purpose === "execute" || start === "initiative" ? "horizons" : purpose === "align" ? (start === "department" ? "sidebyside" : "relations") : "columns";
  return (
    <ContentBox boxKey="planner" title={t(`pl.view.${view}`)} sub={t(`pl.purpose.${purpose}.sub`)}
      actions={<ViewSwitch label={t("pl.purposeLabel")} options={PURPOSES.map((p) => ({ value: p, label: t(`pl.purpose.${p}`) }))} value={purpose} onChange={(v) => set({ purpose: v === "plan" ? null : v, start: null, obj: null })} />}
      bar={<FilterBar filterSetId={`planner-${view}`} placeholder={t("pl.search")} q={q} onQ={setQ}
        inline={inline} values={{ start, unit: unitId, right, obj: objId }} onValues={(v) => set({ start: v.start === STARTS[purpose][purpose === "plan" ? 1 : 0] ? null : v.start ?? null, unit: v.unit ?? "", right: v.right ?? null, obj: v.obj ?? null })}
        count={t("pl.objN", { n: objs.length })} />}>
      {view === "columns" && <ColumnsPlanner d={d} start={start} unitId={unitId} q={q} onLink={(from) => setLink({ from })} />}
      {view === "horizons" && <Horizons d={d} unitId={unitId} q={q} />}
      {view === "relations" && objId && <Relations d={d} objId={objId} onLink={(from) => setLink({ from })} onPick={(id) => set({ obj: id })} />}
      {view === "sidebyside" && <SideBySide d={d} left={unitId} right={right} q={q} onAdd={() => setLink({ fromUnit: unitId, toUnit: right })} />}
      {view === "review" && <Review d={d} unitId={unitId} q={q} />}
      {link && <LinkModal d={d} {...link} onClose={() => setLink(null)} />}
    </ContentBox>
  );
}

/** Link one objective to another strategy's objective. */
export function LinkModal({ d, from, fromUnit, toUnit, onClose }: { d: P; from?: string; fromUnit?: string; toUnit?: string; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const H = useP(d);
  const label = (o: Obj) => `${H.unitName(o)} · ${o.name}`;
  const fromOpts = d.objectives.filter((o) => !fromUnit || o.unitId === fromUnit);
  const [v, setV] = useState({ from: from ?? fromOpts[0]?.id ?? "", to: "", kind: "depends_on" as LinkKind, note: "", reviewOn: "" });
  const fo = H.obj(v.from);
  const toOpts = d.objectives.filter((o) => o.id !== v.from && (toUnit ? o.unitId === toUnit : o.unitId !== fo?.unitId));
  const save = async () => { const r = await run(() => linkStrategies(slug, { fromId: v.from, toId: v.to, kind: v.kind, note: v.note, reviewOn: v.reviewOn || null })); if (r.ok) onClose(); };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("pl.linkTitle")} actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" disabled={!v.from || !v.to} onClick={save}>{t("common.save")}</Button></>}>
      <Field label={t("pl.from")}><Select value={v.from} options={fromOpts.map((o) => ({ value: o.id, label: label(o) }))} onChange={(x) => setV({ ...v, from: x, to: "" })} /></Field>
      <Field label={t("pl.kind")}><Select value={v.kind} options={LINK_KINDS.map((k) => ({ value: k, label: t(`pl.kind.${k}`) }))} onChange={(x) => setV({ ...v, kind: x as LinkKind })} /></Field>
      <Field label={t("pl.to")}><Select value={v.to} placeholder={t("pl.pickStrategy")} options={toOpts.map((o) => ({ value: o.id, label: label(o) }))} onChange={(x) => setV({ ...v, to: x })} /></Field>
      <Field label={t("pl.note")}><TextInput value={v.note} onChange={(e) => setV({ ...v, note: e.target.value })} /></Field>
      <Field label={t("pl.reviewOn")}><TextInput type="date" value={v.reviewOn} onChange={(e) => setV({ ...v, reviewOn: e.target.value })} /></Field>
    </Modal>
  );
}

/** Links of one objective to other strategies (PV1 bottom, PV3 right). */
export function LinksList({ d, objId }: { d: P; objId: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const H = useP(d);
  const ls = H.linksOf(objId);
  if (!ls.length) return <p className="m-0 text-[13.5px] text-t2">{t("pl.noLinks")}</p>;
  return (
    <div className="flex flex-col gap-2">
      {ls.map((l) => (
        <div key={l.id} data-link={l.other.name} className="group flex items-start gap-3 rounded-btn border border-bd p-2.5">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="kicker">{t(l.outgoing ? `pl.kind.${l.kind}` : `pl.kindIn.${l.kind}`)} · {H.unitName(l.other)}</span>
            <button type="button" onClick={() => open(`objective:${l.other.id}`)} className="text-left text-[14px] font-semibold hover:text-navy">{l.other.name}</button>
            {l.note && <span className="text-[13px] text-t2">{l.note}</span>}
          </span>
          <Pill s={l.other.status} />
          {(H.may(H.obj(objId)!) || H.may(l.other)) && <button type="button" aria-label={t("pl.unlink", { name: l.other.name })} onClick={() => run(() => deleteLink(slug, l.id))} className="text-[15px] text-mut opacity-0 hover:text-[var(--st-off-tx)] focus:opacity-100 group-hover:opacity-100">×</button>}
        </div>
      ))}
    </div>
  );
}

type Col = { k: Kind | "unit" | "person"; title: string; items: { id: string; name: string; sub?: string; ownerId?: string | null; edit?: Kind; editable?: boolean; n?: number }[]; add?: () => void };

/** PV1 · Columns with a chosen start: the first column is your choice, every next column follows the hierarchy. */
function ColumnsPlanner({ d, start, unitId, q, onLink }: { d: P; start: string; unitId: string; q: string; onLink: (from: string) => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const ops = useOps();
  const H = useP(d);
  const [sel, setSel] = useState<Record<number, string>>({});
  const match = (n: string) => !q || n.toLowerCase().includes(q.toLowerCase());
  const objItem = (o: Obj) => ({ id: o.id, name: o.name, sub: o.supportsId ? `↑ ${H.obj(o.supportsId)?.name ?? ""}` : o.unitId ? `↑ ${t("ostr.notLinked")}` : d.pillars.find((p) => p.id === o.pillarId)?.name, ownerId: o.ownerId, edit: "objective" as Kind, editable: H.may(o), n: H.linksOf(o.id).length || undefined });
  const krsOf = (oid: string) => d.krs.filter((k) => k.objectiveId === oid).map((k) => ({ id: k.id, name: k.name, sub: `${k.baseline} → ${k.target}${k.unitLabel} · ${k.progress}%`, ownerId: k.ownerId, edit: "key_result" as Kind, editable: H.may({ ownerId: k.ownerId, unitId: H.obj(oid)?.unitId }) }));
  const inisOf = (pred: (i: P["initiatives"][number]) => boolean) => d.initiatives.filter(pred).map((i) => ({ id: i.id, name: i.name, sub: `${fmtDay(i.start)}${i.start ? " – " : ""}${fmtDay(i.due)} · ${t("sb.tasksN", { n: d.tasks.filter((x) => x.initiativeId === i.id).length })}`, ownerId: i.ownerId, edit: "initiative" as Kind, editable: H.may({ ownerId: i.ownerId, unitId: H.obj(i.objectiveId)?.unitId }) }));
  const tasksOf = (iid: string) => d.tasks.filter((x) => x.initiativeId === iid).map((x) => ({ id: x.id, name: x.name, sub: x.status === "done" ? t("taskStatus.done") : x.due ? t("pl.dueOn", { d: fmtDay(x.due) }) : t("pl.noDate"), ownerId: x.ownerId, edit: "task" as Kind, editable: d.isAdmin || x.ownerId === d.me }));
  const unitObjs = (o: Obj) => !unitId || o.unitId === unitId;
  const cols: Col[] = [];
  const pick = (i: number, items: Col["items"]) => (items.some((x) => x.id === sel[i]) ? sel[i] : items[0]?.id) ?? "";
  // Build the chain column by column; each column after the first follows the item picked in the one before.
  const push = (c: Col) => { cols.push({ ...c, items: c.items.filter((x) => match(x.name) || cols.length > 0) }); return pick(cols.length - 1, cols[cols.length - 1]!.items); };
  const tail = (objId: string) => {
    const iniParent = cols[cols.length - 1]?.k === "key_result" ? null : objId;
    void iniParent;
    const i = push({ k: "initiative", title: t("sb.cols.initiative"), items: inisOf((x) => x.objectiveId === objId), add: () => ops.add("initiative", { name: t("sb.new.initiative"), objectiveId: objId }) });
    if (i) push({ k: "task", title: t("sb.cols.task"), items: tasksOf(i), add: () => ops.add("task", { name: t("sb.new.task"), initiativeId: i }) });
  };
  const fromObjective = (o: string) => { if (!o) return; const k = push({ k: "key_result", title: t("sb.cols.key_result"), items: krsOf(o), add: () => ops.add("key_result", { name: t("sb.new.key_result"), objectiveId: o }) }); void k; tail(o); };
  let objSel = "";
  if (start === "pillar") {
    const p = push({ k: "pillar", title: t("sb.cols.pillar"), items: d.pillars.map((x) => ({ id: x.id, name: x.name, sub: `${x.progress}% · ${t(`status.${x.status}`)}`, edit: "pillar" as Kind, editable: d.isAdmin })) });
    objSel = push({ k: "objective", title: t("sb.cols.objective"), items: d.objectives.filter((o) => o.pillarId === p && unitObjs(o)).map(objItem), add: () => ops.add("objective", { name: t("sb.new.objective"), pillarId: p }) });
    fromObjective(objSel);
  } else if (start === "department") {
    const roots = d.units.filter((u) => u.parentId === d.company.rootId);
    const u = push({ k: "unit", title: t("pl.cols.unit"), items: roots.map((x) => ({ id: x.id, name: x.name, sub: t("pl.unitSub", { n: d.objectives.filter((o) => o.unitId === x.id).length, s: t(`ostr.state.${x.state}`) }), ownerId: x.leadId })) });
    const unit = H.unit(u);
    objSel = push({ k: "objective", title: t("sb.cols.objective"), items: d.objectives.filter((o) => o.unitId === u).map(objItem),
      add: unit && (d.isAdmin || d.leadOf.includes(unit.id)) ? () => run(() => addDeptObjective(slug, unit.id, { name: t("sb.new.objective"), pillarId: d.pillars[0]?.id ?? null, supportsId: null, ownerId: unit.leadId })) : undefined });
    fromObjective(objSel);
  } else if (start === "objective") {
    objSel = push({ k: "objective", title: t("sb.cols.objective"), items: d.objectives.filter(unitObjs).map(objItem) });
    fromObjective(objSel);
  } else if (start === "key_result") {
    const k = push({ k: "key_result", title: t("sb.cols.key_result"), items: d.krs.filter((x) => unitObjs(H.obj(x.objectiveId) ?? ({} as Obj))).flatMap((x) => krsOf(x.objectiveId).filter((y) => y.id === x.id)) });
    const kr = d.krs.find((x) => x.id === k);
    objSel = kr?.objectiveId ?? "";
    if (kr) { const i = push({ k: "initiative", title: t("sb.cols.initiative"), items: inisOf((x) => x.keyResultId === kr.id || (x.objectiveId === kr.objectiveId && !x.keyResultId)), add: () => ops.add("initiative", { name: t("sb.new.initiative"), objectiveId: kr.objectiveId, keyResultId: kr.id }) });
      if (i) push({ k: "task", title: t("sb.cols.task"), items: tasksOf(i), add: () => ops.add("task", { name: t("sb.new.task"), initiativeId: i }) }); }
  } else if (start === "kpi") {
    const k = push({ k: "kpi", title: t("sb.cols.kpi"), items: d.kpis.map((x) => ({ id: x.id, name: x.name, sub: `${x.value} / ${x.target}${x.unitLabel}`, ownerId: x.ownerId })) });
    const kp = d.kpis.find((x) => x.id === k);
    objSel = push({ k: "objective", title: t("pl.cols.measures"), items: d.objectives.filter((o) => o.id === kp?.objectiveId).map(objItem) });
    if (objSel) tail(objSel);
  } else if (start === "owner") {
    const owners = d.people.filter((p) => d.objectives.some((o) => o.ownerId === p.id));
    const p = push({ k: "person", title: t("pl.cols.owner"), items: owners.map((x) => ({ id: x.id, name: x.name, sub: t("pl.objN", { n: d.objectives.filter((o) => o.ownerId === x.id).length }), ownerId: x.id })) });
    objSel = push({ k: "objective", title: t("pl.cols.theirObjectives"), items: d.objectives.filter((o) => o.ownerId === p).map(objItem) });
    if (objSel) tail(objSel);
  }
  const selObj = H.obj(objSel);
  return (
    <div data-testid="pl-columns" className="flex flex-col gap-4 pt-3">
      <div className="grid overflow-hidden rounded-box border border-bd" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0,1fr))` }}>
        {cols.map((c, i) => {
          const cur = pick(i, c.items);
          return (
            <section key={`${c.k}-${i}`} aria-label={c.title} data-col={c.k} className="flex min-h-[380px] min-w-0 flex-col border-r border-bd last:border-r-0">
              <header className="flex items-center justify-between border-b border-bd bg-soft px-3 py-2"><span className="kicker">{c.title}</span><span className="text-[12px] text-t2">{c.items.length}</span></header>
              {c.items.map((x) => (
                <div key={x.id} data-pl-item={x.name} className={cn("group flex items-start gap-1.5 border-b border-bd-2 px-2 py-1.5", cur === x.id && i < cols.length - 1 && "bg-[var(--sel)]")}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    {x.edit && x.editable ? <Editable value={x.name} label={t("sb.nameOf", { name: x.name })} className="text-[13.5px] font-semibold" onSave={(v) => ops.set(x.edit!, x.id, { name: v })} />
                      : <span className="px-1 text-[13.5px] font-semibold">{x.name}</span>}
                    {x.sub && <span className="truncate px-1 text-[12px] text-t2">{x.sub}</span>}
                  </span>
                  {x.n && <span className="rounded-full bg-soft px-1.5 text-[11px] font-bold text-navy" title={t("pl.linksN", { n: x.n })}>{x.n}</span>}
                  <Person d={H.kit()} id={x.ownerId ?? null} size={20} />
                  {x.edit && x.editable && x.edit !== "pillar" && <DeleteX k={x.edit} id={x.id} name={x.name} />}
                  {i < cols.length - 1 && <button type="button" aria-pressed={cur === x.id} onClick={() => setSel({ ...Object.fromEntries(Object.entries(sel).filter(([k]) => Number(k) < i)), [i]: x.id })} className="rounded px-1 text-navy hover:bg-white"><span aria-hidden>›</span><span className="sr-only">{t("sb.open", { name: x.name })}</span></button>}
                </div>
              ))}
              {c.add && <AddButton className="m-2" label={t(`sb.chipLong.${c.k === "unit" || c.k === "person" ? "objective" : c.k}`)} onClick={c.add} />}
            </section>
          );
        })}
      </div>
      {selObj && (
        <section aria-label={t("pl.linksOf", { name: selObj.name })} className="flex flex-col gap-2 rounded-box border border-bd p-4">
          <span className="flex items-center gap-2"><TypeChip k="objective" /><b className="text-[15px]">{selObj.name}</b><span className="text-[13px] text-t2">· {t("pl.linksToOthers")}</span>
            {H.may(selObj) && <Button className="ml-auto" onClick={() => onLink(selObj.id)}>{t("pl.linkStrategy")}</Button>}</span>
          {selObj.supportsId && <span className="text-[13px]"><span className="kicker mr-2">{t("pl.supportsCompany")}</span>{H.obj(selObj.supportsId)?.name}</span>}
          <LinksList d={d} objId={selObj.id} />
        </section>
      )}
    </div>
  );
}

const HZ = ["week", "d90", "d180", "none"] as const;
/** PV2 · Initiative → week / 90 / 180 days: its open tasks fall into horizons by due date; drag between horizons to re-plan. */
function Horizons({ d, unitId, q }: { d: P; unitId: string; q: string }) {
  const t = useT();
  const ops = useOps();
  const H = useP(d);
  const inis = d.initiatives.filter((i) => { const o = H.obj(i.objectiveId); return o && (!unitId || o.unitId === unitId || (!o.unitId && !unitId)); });
  const [sel, setSel] = useState<string>("");
  const [over, setOver] = useState<string | null>(null);
  const ini = inis.find((i) => i.id === sel) ?? inis[0];
  const T = d.today;
  const hz = (due: string | null): (typeof HZ)[number] => { if (!due) return "none"; const n = daysTo(due, T); return n <= 7 ? "week" : n <= 97 ? "d90" : "d180"; };
  const target: Record<(typeof HZ)[number], string | null> = { week: addDays(T, 7), d90: addDays(T, 60), d180: addDays(T, 150), none: null };
  const range: Record<(typeof HZ)[number], string> = { week: `${fmtDay(T)} – ${fmtDay(addDays(T, 7))}`, d90: `${fmtDay(addDays(T, 8))} – ${fmtDay(addDays(T, 97))}`, d180: `${fmtDay(addDays(T, 98))} – ${fmtDay(addDays(T, 187))}`, none: t("pl.dragInto") };
  const open = ini ? d.tasks.filter((x) => x.initiativeId === ini.id && x.status !== "done" && (!q || x.name.toLowerCase().includes(q.toLowerCase()))) : [];
  const o = ini ? H.obj(ini.objectiveId) : undefined;
  const editable = !!o && H.may(o);
  const who = d.people.filter((p) => open.some((x) => x.ownerId === p.id));
  return (
    <div data-testid="pl-horizons" className="grid grid-cols-[240px_minmax(0,1fr)] gap-4 pt-3">
      <section aria-label={t("sb.cols.initiative")} className="flex flex-col rounded-box border border-bd">
        <header className="flex justify-between border-b border-bd bg-soft px-3 py-2"><span className="kicker">{t("sb.cols.initiative")}</span><span className="text-[12px] text-t2">{inis.length}</span></header>
        {inis.map((i) => (
          <button key={i.id} type="button" aria-pressed={ini?.id === i.id} onClick={() => setSel(i.id)} className={cn("flex flex-col border-b border-bd-2 px-3 py-2 text-left", ini?.id === i.id ? "bg-[var(--sel)]" : "hover:bg-soft")}>
            <b className="text-[13.5px]">{i.name}</b><span className="text-[12px] text-t2">{H.obj(i.objectiveId)?.name}</span></button>))}
      </section>
      {ini ? (
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3 rounded-box bg-soft px-4 py-3">
            <TypeChip k="initiative" /><b className="text-[16px]">{ini.name}</b><Pill s={ini.status} pct={ini.progress} />
            <span className="text-[13px] text-t2">↑ {o?.name} · {o ? H.unitName(o) : ""} · {fmtDay(ini.start)} – {fmtDay(ini.due)}</span>
            <span className="ml-auto"><Person d={H.kit()} id={ini.ownerId} size={24} /></span>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {HZ.map((h) => {
              const list = open.filter((x) => hz(x.due) === h);
              return (
                <section key={h} aria-label={t(`pl.hz.${h}`)} data-hz={h} className={cn("flex min-h-[300px] flex-col gap-2 rounded-box border border-bd p-2", over === h && "bg-[var(--sel)]")}
                  onDragOver={editable ? (e) => { e.preventDefault(); setOver(h); } : undefined} onDragLeave={() => setOver(null)}
                  onDrop={editable ? (e) => { setOver(null); const id = e.dataTransfer.getData("text/task"); const x = open.find((y) => y.id === id); if (x && hz(x.due) !== h) ops.set("task", id, { due: target[h] }); } : undefined}>
                  <header className="flex flex-col px-1"><span className="flex justify-between"><b className="text-[14px]">{t(`pl.hz.${h}`)}</b><span className="text-[12px] text-t2">{list.length}</span></span><span className="text-[12px] text-t2">{range[h]}</span></header>
                  {list.map((x) => {
                    const late = x.due && daysTo(x.due, T) < 0;
                    return (
                      <div key={x.id} data-task={x.name} draggable={editable} onDragStart={(e) => e.dataTransfer.setData("text/task", x.id)} className={cn("group flex flex-col gap-1 rounded-btn border bg-white p-2 text-[13px] shadow-box", late ? "border-[var(--st-off-dot)]" : "border-bd", editable && "cursor-grab")}>
                        <span className="flex items-start gap-1"><Editable multiline value={x.name} label={t("sb.nameOf", { name: x.name })} disabled={!editable} className="flex-1 text-[13px]" onSave={(v) => ops.set("task", x.id, { name: v })} />{editable && <DeleteX k="task" id={x.id} name={x.name} />}</span>
                        <span className="flex items-center gap-1.5"><OwnerPick d={H.kit(o)} value={x.ownerId} size={18} label={t("sb.ownerOf", { name: x.name })} onSave={(v) => ops.set("task", x.id, { ownerId: v })} />
                          <DateCell value={x.due} disabled={!editable} label={t("sb.dueOf", { name: x.name })} onSave={(v) => ops.set("task", x.id, { due: v })} /></span>
                      </div>
                    );
                  })}
                  {editable && <AddButton label={t("sb.chipLong.task")} onClick={() => ops.add("task", { name: t("sb.new.task"), initiativeId: ini.id, due: target[h] })} />}
                </section>
              );
            })}
          </div>
          <section aria-label={t("pl.who")} className="rounded-box border border-bd p-3">
            <span className="kicker">{t("pl.who")}</span><span className="ml-2 text-[12.5px] text-t2">{t("pl.whoSub")}</span>
            <table className="mt-2 text-[13px]"><thead><tr><th />{(["week", "d90", "d180"] as const).map((h) => <th key={h} className="px-3 text-right font-semibold text-t2">{t(`pl.hz.${h}`)}</th>)}</tr></thead>
              <tbody>{who.map((p) => <tr key={p.id} data-who={p.name}><th scope="row" className="flex items-center gap-2 py-1 pr-3 text-left font-normal"><Person d={H.kit()} id={p.id} size={18} />{p.name}</th>
                {(["week", "d90", "d180"] as const).map((h) => { const n = open.filter((x) => x.ownerId === p.id && hz(x.due) === h).length; return <td key={h} className={cn("px-3 text-right tabular-nums", n >= 3 && "font-bold text-[var(--st-off-tx)]")}>{n}</td>; })}</tr>)}</tbody></table>
          </section>
        </div>
      ) : <p className="text-t2">{t("pl.noInitiatives")}</p>}
    </div>
  );
}

/** PV3 · Objective relationships: what it supports on the left, the objective in the middle, linked strategies on the right. */
function Relations({ d, objId, onLink, onPick }: { d: P; objId: string; onLink: (from: string) => void; onPick: (id: string) => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const H = useP(d);
  const o = H.obj(objId)!;
  const co = H.companyOf(o);
  const pillar = d.pillars.find((p) => p.id === (co ?? o).pillarId);
  const links = H.linksOf(o.id);
  const risky = links.filter((l) => l.other.status === "at_risk" || l.other.status === "off_track");
  const touching = co ? d.objectives.filter((x) => x.id !== o.id && x.unitId && x.unitId !== o.unitId && H.companyOf(x)?.id === co.id && !links.some((l) => l.other.id === x.id)) : [];
  const Card = ({ k, x, sub }: { k: string; x: { name: string; id?: string }; sub: string }) => (
    <div className="flex flex-col gap-0.5 rounded-btn border border-bd bg-white p-2.5"><span className="kicker">{k}</span>
      {x.id ? <button type="button" onClick={() => open(`objective:${x.id}`)} className="text-left text-[14px] font-semibold hover:text-navy">{x.name}</button> : <b className="text-[14px]">{x.name}</b>}
      <span className="text-[12.5px] text-t2">{sub}</span></div>
  );
  const owner = (id: string | null) => d.people.find((p) => p.id === id)?.name ?? "";
  return (
    <div data-testid="pl-relations" className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.3fr)] gap-4 pt-3">
      <section aria-label={t("pl.itSupports")} className="flex flex-col gap-2">
        <span className="kicker">{t("pl.itSupports")}</span>
        {pillar && <Card k={t("pl.pillar")} x={pillar} sub={`${t("ostr.company")} · ${pillar.progress}% · ${t(`status.${pillar.status}`)}`} />}
        {co && co.id !== o.id && <Card k={t("pl.companyObjective")} x={co} sub={`${d.company.name} · ${owner(co.ownerId)} · ${co.progress}% · ${t(`status.${co.status}`)}`} />}
      </section>
      <section aria-label={t("pl.ourObjective")} className="flex flex-col gap-2">
        <span className="kicker">{t("pl.ourObjective")}</span>
        <div className="flex flex-col gap-1 rounded-box border-2 border-navy bg-white p-3">
          <b className="text-[16px]">{o.name}</b><span className="text-[13px] text-t2">{H.unitName(o)} · {owner(o.ownerId)}</span><Pill s={o.status} pct={o.progress} />
        </div>
        {d.initiatives.filter((i) => i.objectiveId === o.id).map((i) => <Card key={i.id} k={t("pl.initiative")} x={{ name: i.name }} sub={`${owner(i.ownerId)} · ${t("sb.tasksN", { n: d.tasks.filter((x) => x.initiativeId === i.id).length })} · ${t(`status.${i.status}`)}`} />)}
        {risky.map((l) => <p key={l.id} data-watch className="m-0 rounded-btn px-3 py-2 text-[13px]" style={{ background: "var(--st-risk-bg)", color: "var(--st-risk-tx)" }}>{t("pl.watch", { kind: t(`pl.kind.${l.kind}`).toLowerCase(), name: l.other.name, unit: H.unitName(l.other), status: t(`status.${l.other.status}`).toLowerCase() })}</p>)}
      </section>
      <section aria-label={t("pl.linked")} className="flex flex-col gap-2">
        <span className="flex items-center gap-2"><span className="kicker">{t("pl.linkedN", { n: links.length })}</span>{H.may(o) && <Button className="ml-auto" onClick={() => onLink(o.id)}>{t("pl.linkStrategy")}</Button>}</span>
        <LinksList d={d} objId={o.id} />
        {touching.length > 0 && (
          <div className="flex flex-col gap-1.5 rounded-box bg-soft p-3"><span className="kicker">{t("pl.touching", { name: co!.name })}</span>
            {touching.map((x) => <span key={x.id} className="flex items-center gap-2 text-[13px]"><button type="button" onClick={() => onPick(x.id)} className="flex-1 text-left hover:text-navy">{H.unitName(x)} · {x.name}</button>
              {H.may(o) && <button type="button" onClick={() => run(() => linkStrategies(slug, { fromId: o.id, toId: x.id, kind: "delivered_with" }))} className="font-semibold text-navy hover:underline">{t("pl.linkThis")}</button>}</span>)}
          </div>
        )}
      </section>
    </div>
  );
}

/** PV4 · Two units side by side: shared company objectives in the middle, numbered markers for their links, the agreements below. */
function SideBySide({ d, left, right, q, onAdd }: { d: P; left: string; right: string; q: string; onAdd: () => void }) {
  const t = useT();
  const ops = useOps();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const H = useP(d);
  const L = d.objectives.filter((o) => o.unitId === left), R = d.objectives.filter((o) => o.unitId === right);
  const agreements = d.links.filter((l) => (L.some((o) => o.id === l.fromId) && R.some((o) => o.id === l.toId)) || (R.some((o) => o.id === l.fromId) && L.some((o) => o.id === l.toId)));
  const marks = (id: string) => agreements.map((a, i) => (a.fromId === id || a.toId === id ? i + 1 : 0)).filter(Boolean);
  const coL = new Set(L.map((o) => H.companyOf(o)?.id).filter(Boolean)), coR = new Set(R.map((o) => H.companyOf(o)?.id).filter(Boolean));
  const shared = d.objectives.filter((o) => !o.unitId && coL.has(o.id) && coR.has(o.id));
  const Side = ({ unitId, objs }: { unitId: string; objs: Obj[] }) => {
    const u = H.unit(unitId);
    return (
      <section aria-label={u?.name} className="flex flex-col gap-2">
        <span className="flex items-center gap-2"><Person d={H.kit()} id={u?.leadId ?? null} size={24} /><b className="text-[15px]">{u?.name}</b>{u && <span className="text-[12.5px] text-t2">{t(`ostr.state.${u.state}`)}</span>}</span>
        {objs.filter((o) => !q || o.name.toLowerCase().includes(q.toLowerCase())).map((o) => (
          <div key={o.id} data-side={o.name} className="group flex flex-col gap-0.5 rounded-btn border border-bd bg-white p-2.5">
            <span className="flex items-start gap-1.5"><Editable value={o.name} label={t("sb.nameOf", { name: o.name })} disabled={!H.may(o)} className="flex-1 text-[13.5px] font-semibold" onSave={(v) => ops.set("objective", o.id, { name: v })} />
              {marks(o.id).map((m) => <span key={m} className="grid h-5 w-5 place-items-center rounded-full bg-navy text-[11px] font-bold text-white">{m}</span>)}<Person d={H.kit()} id={o.ownerId} size={18} /></span>
            <span className="text-[12.5px] text-t2">↑ {H.obj(o.supportsId)?.name ?? t("ostr.notLinked")}</span>
          </div>))}
      </section>
    );
  };
  const cols: Column<(typeof agreements)[number]>[] = [
    { key: "n", header: "#", width: "40px", cell: (a) => <span className="grid h-5 w-5 place-items-center rounded-full bg-navy text-[11px] font-bold text-white">{agreements.indexOf(a) + 1}</span> },
    { key: "from", header: t("pl.from"), cell: (a) => <button type="button" onClick={() => open(`objective:${a.fromId}`)} className="text-left hover:text-navy">{H.obj(a.fromId)?.name}</button> },
    { key: "kind", header: t("pl.kind"), width: "170px", cell: (a) => <Select aria-label={t("pl.kindOf", { n: agreements.indexOf(a) + 1 })} className="h-8 text-[13px]" value={a.kind} options={LINK_KINDS.map((k) => ({ value: k, label: t(`pl.kind.${k}`) }))} onChange={(v) => run(() => updateLink(slug, a.id, { kind: v as LinkKind }))} /> },
    { key: "to", header: t("pl.to"), cell: (a) => <button type="button" onClick={() => open(`objective:${a.toId}`)} className="text-left hover:text-navy">{H.obj(a.toId)?.name}</button> },
    { key: "status", header: t("sb.col.status"), width: "130px", cell: (a) => <Pill s={H.obj(a.toId)?.status ?? "not_started"} /> },
    { key: "review", header: t("pl.review"), width: "140px", cell: (a) => <DateCell value={a.reviewOn} label={t("pl.reviewOf", { n: agreements.indexOf(a) + 1 })} onSave={(v) => run(() => updateLink(slug, a.id, { reviewOn: v }))} /> },
    { key: "x", header: "", width: "40px", cell: (a) => <button type="button" aria-label={t("pl.unlink", { name: H.obj(a.toId)?.name ?? "" })} onClick={() => run(() => deleteLink(slug, a.id))} className="text-mut hover:text-[var(--st-off-tx)]">×</button> },
  ];
  return (
    <div data-testid="pl-sidebyside" className="flex flex-col gap-4 pt-3">
      <div className="grid grid-cols-[minmax(0,1fr)_260px_minmax(0,1fr)] gap-4">
        <Side unitId={left} objs={L} />
        <section aria-label={t("pl.shared")} className="flex flex-col gap-2 self-start rounded-box bg-soft p-3"><span className="kicker">{t("pl.shared")}</span>
          {shared.length ? shared.map((o) => <span key={o.id} className="rounded-btn bg-white px-2.5 py-2 text-[13.5px] font-semibold">{o.name}</span>) : <span className="text-[13px] text-t2">{t("pl.noShared")}</span>}</section>
        <Side unitId={right} objs={R} />
      </div>
      <section aria-label={t("pl.agreements")} className="flex flex-col gap-1">
        <span className="flex items-center gap-2"><b className="text-[15px]">{t("pl.agreements")}</b><span className="text-[13px] text-t2">{t("pl.agreementsSub", { n: agreements.length, r: agreements.filter((a) => ["at_risk", "off_track"].includes(H.obj(a.toId)?.status ?? "")).length })}</span>
          {(d.isAdmin || d.leadOf.includes(left) || d.leadOf.includes(right)) && <Button variant="primary" className="ml-auto" onClick={onAdd}>{t("pl.addAgreement")}</Button>}</span>
        <div className="overflow-x-auto"><DataTable label={t("pl.agreements")} columns={cols} rows={agreements} rowKey={(a) => a.id} /></div>
      </section>
    </div>
  );
}

const PRESETS = ["plan", "align", "execute", "review"] as const;
type Row = { key: string; k: "objective" | "key_result" | "initiative"; id: string; name: string; ownerId: string | null; status: Status; progress: number; due?: string | null; start?: string | null; obj: Obj; last: Obj["last"]; sub?: string };
/** PV5 · Review table with purpose presets: the purpose picks the columns; status and decisions are saved as check-ins. */
function Review({ d, unitId, q }: { d: P; unitId: string; q: string }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const ops = useOps();
  const H = useP(d);
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>("review");
  const objs = d.objectives.filter((o) => (unitId ? o.unitId === unitId : !o.unitId) && (!q || o.name.toLowerCase().includes(q.toLowerCase())));
  const rows: Row[] = objs.flatMap((o) => [
    { key: o.id, k: "objective" as const, id: o.id, name: o.name, ownerId: o.ownerId, status: o.status, progress: o.progress, due: o.due, obj: o, last: o.last },
    ...d.krs.filter((k) => k.objectiveId === o.id).map((k) => ({ key: k.id, k: "key_result" as const, id: k.id, name: k.name, ownerId: k.ownerId, status: k.status, progress: k.progress, obj: o, last: k.last, sub: `${k.current} / ${k.target}${k.unitLabel}` })),
    ...d.initiatives.filter((i) => i.objectiveId === o.id).map((i) => ({ key: i.id, k: "initiative" as const, id: i.id, name: i.name, ownerId: i.ownerId, status: i.status, progress: i.progress, due: i.due, start: i.start, obj: o, last: i.last, sub: t("sb.tasksN", { n: d.tasks.filter((x) => x.initiativeId === i.id).length }) })),
  ]);
  const checkIn = (r: Row, status: Status, next: string) => run(() => checkInItem(slug, `${r.k}:${r.id}`, { status, confidence: 2, krs: {}, note: "", next }));
  const may = (r: Row) => H.may({ ownerId: r.ownerId, unitId: r.obj.unitId }) || H.may(r.obj);
  const nextTask = (r: Row) => d.tasks.filter((x) => x.status !== "done" && (r.k === "initiative" ? x.initiativeId === r.id : d.initiatives.some((i) => i.objectiveId === r.obj.id && i.id === x.initiativeId))).sort((a, b) => (a.due ?? "9") < (b.due ?? "9") ? -1 : 1)[0];
  const name: Column<Row> = { key: "name", header: t("sb.col.name"), cell: (r) => <span className="flex items-center gap-1.5" style={{ paddingLeft: r.k === "objective" ? 0 : 22 }} data-review={r.name}><TypeChip k={r.k} /><button type="button" onClick={() => open(`${r.k}:${r.id}`)} className={cn("text-left hover:text-navy", r.k === "objective" && "font-semibold")}>{r.name}</button>{r.sub && <span className="text-[12px] text-t2">· {r.sub}</span>}</span> };
  const owner: Column<Row> = { key: "owner", header: t("sb.col.owner"), width: "60px", cell: (r) => <OwnerPick d={H.kit(r.obj)} value={r.ownerId} label={t("sb.ownerOf", { name: r.name })} onSave={(v) => ops.set(r.k, r.id, { ownerId: v })} /> };
  const due: Column<Row> = { key: "due", header: t("sb.col.due"), width: "130px", cell: (r) => r.k === "key_result" ? <span className="text-mut">—</span> : <DateCell value={r.due ?? null} disabled={!may(r)} label={t("sb.dueOf", { name: r.name })} onSave={(v) => ops.set(r.k, r.id, { due: v })} /> };
  const byPreset: Record<(typeof PRESETS)[number], Column<Row>[]> = {
    plan: [owner, { key: "start", header: t("sb.col.start"), width: "130px", cell: (r) => r.k === "initiative" ? <DateCell value={r.start ?? null} disabled={!may(r)} label={t("sb.startOf", { name: r.name })} onSave={(v) => ops.set("initiative", r.id, { start: v })} /> : <span className="text-mut">—</span> }, due,
      { key: "supports", header: t("pl.col.supports"), cell: (r) => r.k === "objective" ? <span className="text-[13px] text-t2">{H.obj(r.obj.supportsId)?.name ?? "—"}</span> : null }],
    align: [{ key: "supports", header: t("pl.col.supports"), cell: (r) => r.k === "objective" ? <span className="text-[13px] text-t2">{H.obj(r.obj.supportsId)?.name ?? "—"}</span> : null },
      { key: "links", header: t("pl.col.links"), cell: (r) => r.k === "objective" ? <span className="text-[13px]">{H.linksOf(r.id).map((l) => `${t(`pl.kind.${l.kind}`)} ${l.other.name}`).join(" · ") || "—"}</span> : null },
      { key: "unit", header: t("pl.unit"), width: "160px", cell: (r) => <span className="text-[13px] text-t2">{H.unitName(r.obj)}</span> }],
    execute: [owner, { key: "next", header: t("pl.col.nextTask"), cell: (r) => { const x = r.k === "key_result" ? undefined : nextTask(r); return x ? <span className="text-[13px]">{x.name} <span className="text-t2">· {fmtDay(x.due) || t("pl.noDate")}</span></span> : <span className="text-mut">—</span>; } }, due,
      { key: "blocked", header: t("pl.col.blocked"), width: "90px", align: "right", cell: (r) => { const n = d.tasks.filter((x) => x.status === "blocked" && (r.k === "initiative" ? x.initiativeId === r.id : r.k === "objective" && d.initiatives.some((i) => i.objectiveId === r.id && i.id === x.initiativeId))).length; return r.k === "key_result" ? null : <span className={n ? "font-bold text-[var(--st-off-tx)]" : "text-t2"}>{n}</span>; } }],
    review: [
      { key: "status", header: t("sb.col.status"), width: "150px", cell: (r) => r.k !== "key_result" && may(r)
        ? <Select aria-label={t("sb.statusOf", { name: r.name })} className="h-8 w-[130px] text-[13px]" value={r.status} options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))} onChange={(v) => checkIn(r, v as Status, r.last?.next ?? "")} />
        : <Pill s={r.status} /> },
      { key: "progress", header: t("sb.col.progress"), width: "80px", align: "right", cell: (r) => <span className="tabular-nums">{r.progress}%</span> },
      { key: "last", header: t("pl.col.last"), width: "150px", cell: (r) => r.last ? <span className="text-[13px] text-t2">{fmtDay(r.last.at)} · {r.last.by}</span> : <span className="text-mut">—</span> },
      { key: "decision", header: t("pl.col.decision"), cell: (r) => r.k === "key_result"
        ? <button type="button" onClick={() => open(`key_result:${r.id}`)} className="text-[13px] font-semibold text-navy hover:underline">+ {t("pl.checkIn")}</button>
        : <Editable value={r.last?.next || ""} label={t("pl.decisionOf", { name: r.name })} disabled={!may(r)} className="w-full text-[13px]" onSave={(v) => checkIn(r, r.status, v)} /> }],
  };
  return (
    <div data-testid="pl-review" className="flex flex-col gap-3 pt-3">
      <div role="tablist" aria-label={t("pl.presets")} className="grid grid-cols-4 gap-2">
        {PRESETS.map((p) => (
          <button key={p} type="button" role="tab" aria-selected={preset === p} onClick={() => setPreset(p)} className={cn("flex flex-col rounded-box border p-3 text-left", preset === p ? "border-navy bg-[var(--sel)]" : "border-bd hover:bg-soft")}>
            <b className="text-[14px]">{t(`pl.preset.${p}`)}</b><span className="text-[12.5px] text-t2">{t(`pl.preset.${p}.cols`)}</span></button>))}
      </div>
      <div className="overflow-x-auto"><DataTable label={t("pl.view.review")} columns={[name, ...byPreset[preset]]} rows={rows} rowKey={(r) => r.key} /></div>
      <p className="m-0 text-[12.5px] text-t2">{t("pl.reviewHint")}</p>
    </div>
  );
}
