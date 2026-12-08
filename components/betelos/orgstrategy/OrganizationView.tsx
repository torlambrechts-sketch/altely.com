"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { OverviewStats } from "../overview/OverviewBox";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { Button } from "../Button";
import { TextArea } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { saveCharter } from "@/lib/db/deptActions";
import { pillarOf } from "@/lib/domain/orgStrategy";
import { StatePill, Avatar, allObjectives, objName, canEdit, typeLabel, SupportsSelect, AddObjectiveModal, LifecycleButtons, type Vm, type Unit } from "./shared";

const VIEWS = ["matrix", "cards", "chart"] as const;
const STATES = ["published", "in_review", "draft", "not_started"] as const;

/** Units in organisation order (depth first), with their depth. */
function ordered(vm: Vm) {
  const out: { u: Unit; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) => vm.units.filter((u) => u.parentId === parent).forEach((u) => { out.push({ u, depth }); walk(u.id, depth + 1); });
  walk(vm.company.rootId, 0);
  return out;
}

/**
 * Strategy › Organization (mockup OS1 Matrix, OS2 Strategy house, OS3 Org chart): the company strategy and every unit's strategy
 * beneath it, by pillar. Units can be edited in place by their lead (or an admin); clicking an objective or a unit opens it in the drawer.
 */
export function OrganizationView({ vm }: { vm: Vm }) {
  const t = useT();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const view = (VIEWS as readonly string[]).includes(params.get("view") ?? "") ? (params.get("view") as (typeof VIEWS)[number]) : "matrix";
  const setView = (v: string) => { const q = new URLSearchParams(params); if (v === "matrix") q.delete("view"); else q.set("view", v); router.replace(`${path}?${q}`, { scroll: false }); };
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [add, setAdd] = useState<{ u: Unit; supports?: string } | null>(null);
  const all = allObjectives(vm);
  const rows = ordered(vm).filter(({ u }) => (!f.state || u.state === f.state) && (!q || `${u.name} ${u.objectives.map((o) => o.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())));
  const pillars = vm.pillars.filter((p) => !f.pillar || p.id === f.pillar);
  return (
    <ContentBox boxKey="org-strategy" title={t(`ostr.view.${view}`)} sub={t(`ostr.sub.${view}`)}
      actions={<ViewSwitch label={t("ostr.org")} options={VIEWS.map((v) => ({ value: v, label: t(`ostr.view.${v}`) }))} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="org-strategy" placeholder={t("ostr.search")} q={q} onQ={setQ} values={f} onValues={setF}
        inline={[{ key: "state", label: t("plan.col.status"), all: t("ostr.all"), options: STATES.map((s) => ({ value: s, label: t(`ostr.state.${s}`) })) }, { key: "pillar", label: t("plan.type.pillar"), all: t("ostr.allN", { n: vm.pillars.length }), options: vm.pillars.map((p) => ({ value: p.id, label: p.name })) }]}
        count={t("ostr.unitsN", { n: rows.length })} />}>
      {view === "matrix" && <Matrix vm={vm} rows={rows} pillars={pillars} all={all} onAdd={(u, supports) => setAdd({ u, supports })} />}
      {view === "cards" && <Cards vm={vm} rows={rows.map((r) => r.u)} pillars={pillars} onAdd={(u) => setAdd({ u })} />}
      {view === "chart" && <Chart vm={vm} rows={rows} />}
      {add && <AddObjectiveModal vm={vm} u={add.u} supports={add.supports} onClose={() => setAdd(null)} />}
    </ContentBox>
  );
}

/** OS1 · Matrix: company row on top, one row per unit, one column per pillar; empty pale cell = nothing for that pillar. */
function Matrix({ vm, rows, pillars, all, onAdd }: { vm: Vm; rows: { u: Unit; depth: number }[]; pillars: Vm["pillars"]; all: ReturnType<typeof allObjectives>; onAdd: (u: Unit, supports?: string) => void }) {
  const t = useT();
  const { open, isSelected } = useItem();
  const chip = (o: { id: string; name: string; supportsId: string | null }) => (
    <button key={o.id} type="button" onClick={() => open(`objective:${o.id}`)} title={o.supportsId ? t("ostr.supportsX", { name: objName(vm, o.supportsId) }) : undefined}
      className={cn("rounded-btn border border-bd bg-white px-2 py-1 text-left text-[13px] text-ink hover:border-navy", isSelected(`objective:${o.id}`) && "border-navy bg-sel")}>{o.name}</button>
  );
  return (
    <div className="overflow-x-auto pt-3" data-testid="org-matrix">
      <table className="w-full border-collapse text-[14px]">
        <thead><tr className="border-b border-bd">
          <th className="w-[230px] px-2 py-2 text-left"><span className="kicker">{t("ostr.unit")}</span></th>
          {pillars.map((p) => <th key={p.id} className="px-2 py-2 text-left align-bottom"><b className="block text-[13.5px] text-ink">{p.name}</b><StatusPill status={p.status} dot label={`${p.progress}% · ${t(`status.${p.status}`)}`} /></th>)}
          <th className="w-[120px] px-2 py-2 text-left"><span className="kicker">{t("plan.col.status")}</span></th>
        </tr></thead>
        <tbody>
          <tr className="border-b border-bd bg-sel/40" data-unit={vm.company.name}>
            <td className="px-2 py-2.5 align-top"><b className="block">{vm.company.name}</b><span className="flex items-center gap-1.5 text-[12.5px] text-t2"><Avatar vm={vm} id={vm.company.leadId} size={18} />{t("ostr.company")}</span></td>
            {pillars.map((p) => <td key={p.id} className="px-2 py-2.5 align-top"><span className="flex flex-col gap-1">{vm.companyObjectives.filter((o) => o.pillarId === p.id).map(chip)}</span></td>)}
            <td className="px-2 py-2.5 align-top"><StatePill state={vm.company.status === "approved" ? "published" : "draft"} /></td>
          </tr>
          {rows.map(({ u, depth }) => {
            const ups = u.objectives.filter((o) => o.supportsId).length;
            return (
              <tr key={u.id} className="border-b border-bd-2" data-unit={u.name}>
                <td className="px-2 py-2.5 align-top" style={{ paddingLeft: 8 + depth * 16 }}><b className="block">{u.name}</b><span className="flex items-center gap-1.5 text-[12.5px] text-t2"><Avatar vm={vm} id={u.leadId} size={18} />{typeLabel(t, u)} · {t("ostr.people", { n: u.headcount })}</span></td>
                {pillars.map((p) => { const os = u.objectives.filter((o) => !o.runTheBusiness && pillarOf(o, all) === p.id); return (
                  <td key={p.id} className={cn("px-2 py-2.5 align-top", !os.length && "bg-[var(--bg)]")} data-cell={`${u.name}|${p.name}`}>
                    <span className="flex flex-col gap-1">{os.map(chip)}
                      {!os.length && canEdit(vm, u.id) && <button type="button" onClick={() => onAdd(u, vm.companyObjectives.find((c) => c.pillarId === p.id)?.id)} aria-label={t("ostr.addFor", { unit: u.name, pillar: p.name })} className="self-start text-[12.5px] font-semibold text-navy opacity-70 hover:opacity-100">{t("ostr.addShort")}</button>}</span>
                  </td>); })}
                <td className="px-2 py-2.5 align-top"><span className="flex flex-col items-start gap-1"><StatePill state={u.state} /><span className="text-[12px] text-t2">{t("ostr.linksUp", { n: ups })}</span></span></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="m-0 mt-2 text-[12.5px] text-t2">{t("ostr.matrixHint")}</p>
    </div>
  );
}

/** OS2 · Strategy house: the company strategy as roof and pillars; every unit strategy as a card, edited in place by its lead. */
function Cards({ vm, rows, pillars, onAdd }: { vm: Vm; rows: Unit[]; pillars: Vm["pillars"]; onAdd: (u: Unit) => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const [kind, setKind] = useState<"department" | "team" | "company">("department");
  const [editing, setEditing] = useState<string | null>(null);
  const all = allObjectives(vm);
  const supportedBy = (id: string) => vm.units.flatMap((u) => u.objectives).filter((o) => o.supportsId === id || all.find((x) => x.id === o.supportsId)?.supportsId === id).length;
  const list = rows.filter((u) => u.type === kind);
  const n = (k: string) => vm.units.filter((u) => u.type === k).length;
  return (
    <div className="flex flex-col gap-4 pt-3" data-testid="org-cards">
      <section className="rounded-box border border-bd p-4" aria-label={t("ostr.companyStrategy")}>
        <div className="flex items-start gap-3"><span className="kicker flex-1">{t("ostr.companyStrategy")} · {t(`ostr.state.${vm.company.status === "approved" ? "published" : "draft"}`)}</span>
          {vm.isAdmin && <Link href={`/${slug}/strategy/foundation`} className="text-[13.5px] font-semibold text-navy hover:underline">{t("ostr.editCompany")}</Link>}</div>
        <p className="m-0 mt-1 text-[18px] font-bold text-navy">{vm.company.vision}</p>
        <div className="mt-3 grid gap-3" style={{ gridTemplateColumns: `repeat(${pillars.length}, minmax(0, 1fr))` }}>
          {pillars.map((p) => (
            <div key={p.id} className="flex flex-col gap-1.5 rounded-btn bg-soft p-3">
              <span className="flex items-center justify-between gap-2"><b className="text-[14px]">{p.name}</b><StatusPill status={p.status} label={t(`status.${p.status}`)} /></span>
              {vm.companyObjectives.filter((o) => o.pillarId === p.id).map((o) => <button key={o.id} type="button" onClick={() => open(`objective:${o.id}`)} className="text-left text-[13px] text-ink hover:text-navy">{o.name}</button>)}
              <span className="text-[12px] text-t2">{t("ostr.supportedBy", { n: vm.companyObjectives.filter((o) => o.pillarId === p.id).reduce((a, o) => a + supportedBy(o.id), 0) })}</span>
            </div>))}
        </div>
      </section>
      <div className="flex items-center gap-3"><h3 className="m-0 text-[17px] font-bold">{t("ostr.unitStrategies")}</h3><span className="text-[13px] text-t2">{t("ostr.unitCounts", { d: n("department"), t: n("team"), c: n("company") })}</span>
        <span role="tablist" aria-label={t("ostr.unitStrategies")} className="ml-auto inline-flex gap-1 rounded-box bg-soft p-1">{(["department", "team", "company"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={cn("rounded-btn px-3 py-1 text-[13.5px]", kind === k ? "bg-white font-semibold text-navy shadow-box" : "text-t2")}>{t(`ostr.kinds.${k}`)}</button>))}</span></div>
      <div className="grid grid-cols-3 gap-4">
        {list.map((u) => {
          const ed = editing === u.id;
          const subs = vm.units.filter((x) => x.parentId === u.id).length;
          return (
            <article key={u.id} data-unit-card={u.name} className={cn("flex flex-col gap-2 rounded-box border bg-white p-4 shadow-box", ed ? "border-navy" : "border-bd")}>
              <div className="flex items-center gap-2"><Avatar vm={vm} id={u.leadId} size={28} /><span className="min-w-0 flex-1"><b className="block text-[15px]">{u.name}</b><span className="text-[12.5px] text-t2">{typeLabel(t, u)}</span></span><StatePill state={u.state} /></div>
              {ed ? <TextArea aria-label={t("ostr.purpose")} rows={2} defaultValue={u.purpose} onBlur={(e) => e.target.value !== u.purpose && run(() => saveCharter(slug, u.id, e.target.value))} />
                : <p className="m-0 text-[13.5px] text-t2">{u.purpose || (u.state === "not_started" ? t("ostr.noStrategy") : "")}</p>}
              {ed ? (
                <div className="flex flex-col gap-2">{u.objectives.map((o) => (
                  <div key={o.id} className="flex flex-col gap-1 rounded-btn bg-soft p-2"><b className="text-[13.5px]">{o.name}</b><span className="flex items-center gap-1.5 text-[12.5px] text-t2">{t("ostr.supports")} <SupportsSelect vm={vm} u={u} o={o} /></span></div>))}
                  <Button onClick={() => onAdd(u)}>{t("ostr.addObjective")}</Button>
                  {pillars.filter((p) => !u.objectives.some((o) => pillarOf(o, all) === p.id)).map((p) => <span key={p.id} className="text-[12.5px] text-t2">{t("ostr.nothingFor", { pillar: p.name })}</span>)}
                </div>
              ) : (
                <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[13.5px]">{u.objectives.slice(0, 4).map((o) => <li key={o.id}><button type="button" onClick={() => open(`objective:${o.id}`)} className="text-left hover:text-navy">{o.name}</button></li>)}</ul>
              )}
              <span className="mt-auto flex items-center justify-between gap-2 border-t border-bd-2 pt-2 text-[12.5px] text-t2">
                <span>{t("ostr.objSubs", { n: u.objectives.length, s: subs })}</span>
                <span className="flex gap-2">
                  {canEdit(vm, u.id) && u.state !== "not_started" && <Button onClick={() => setEditing(ed ? null : u.id)}>{t(ed ? "ostr.done" : "common.edit")}</Button>}
                  {ed ? <LifecycleButtons vm={vm} u={u} /> : u.state === "not_started" ? <LifecycleButtons vm={vm} u={u} /> : <Link href={`/${slug}/strategy/my-strategy?unit=${u.id}`} className="inline-flex h-9 items-center rounded-btn border border-navy px-3 text-[14.5px] font-semibold text-navy hover:bg-sel">{t("ostr.open")}</Link>}
                </span>
              </span>
            </article>
          );
        })}
        {!list.length && <p className="m-0 text-mut">{t("ostr.noneOfKind")}</p>}
      </div>
    </div>
  );
}

/** OS3 · Org chart: the company on top, units by level; each shows its objectives, the pillars they serve and its status. Click opens the unit in the drawer. */
function Chart({ vm, rows }: { vm: Vm; rows: { u: Unit; depth: number }[] }) {
  const t = useT();
  const { open, isSelected } = useItem();
  const all = allObjectives(vm);
  const shown = new Set(rows.map((r) => r.u.id));
  const Node = ({ u }: { u: Unit }) => {
    const ps = new Set(u.objectives.map((o) => pillarOf(o, all)).filter(Boolean));
    return (
      <button type="button" data-chart-unit={u.name} onClick={() => open(`unit:${u.id}`)} aria-pressed={isSelected(`unit:${u.id}`)}
        className={cn("flex w-full flex-col gap-1 rounded-box border bg-white p-3 text-left shadow-box hover:shadow-pop", u.state === "not_started" ? "border-dashed border-ibd" : "border-bd", isSelected(`unit:${u.id}`) && "ring-2 ring-navy")}>
        <span className="flex items-center gap-2"><Avatar vm={vm} id={u.leadId} size={22} /><b className="min-w-0 flex-1 truncate text-[14px]">{u.name}</b></span>
        <span className="text-[12px] text-t2">{typeLabel(t, u)}</span>
        <span className="flex items-center gap-1" aria-label={t("ostr.pillarsServed", { n: ps.size })}>{vm.pillars.map((p, i) => <i key={p.id} title={p.name} className="h-1.5 flex-1 rounded-full" style={{ background: ps.has(p.id) ? `var(--cat-${i})` : "var(--track)" }} />)}</span>
        <span className="flex items-center justify-between text-[12px] text-t2">{t("ostr.objN", { n: u.objectives.length })}<StatePill state={u.state} /></span>
      </button>
    );
  };
  const depts = vm.units.filter((u) => u.parentId === vm.company.rootId);
  const below = (id: string): Unit[] => vm.units.filter((u) => u.parentId === id).flatMap((u) => [u, ...below(u.id)]);
  return (
    <div className="flex flex-col items-stretch gap-4 pt-3" data-testid="org-chart">
      <div className="mx-auto flex w-[360px] flex-col gap-2 rounded-box bg-navy p-4 text-white">
        <span className="text-[12px] font-bold uppercase tracking-[.08em] opacity-80">{t("ostr.companyStrategy")}</span><b className="text-[16px]">{vm.company.name}</b>
        {vm.pillars.map((p) => <span key={p.id} className="flex items-center gap-2 text-[12.5px]"><span className="w-[150px] truncate">{p.name}</span><span className="flex-1"><ProgressBar value={p.progress} status={p.status} width={120} label={p.name} /></span>{p.progress}%</span>)}
      </div>
      <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.max(1, depts.length)}, minmax(0, 1fr))` }}>
        {depts.map((d) => (
          <div key={d.id} className="flex flex-col gap-2 border-t-2 border-bd pt-3">
            {shown.has(d.id) && <Node u={d} />}
            <div className="ml-3 flex flex-col gap-2 border-l-2 border-bd pl-3">{below(d.id).filter((u) => shown.has(u.id)).map((u) => <Node key={u.id} u={u} />)}</div>
          </div>))}
      </div>
      <p className="m-0 flex flex-wrap items-center gap-3 text-[12.5px] text-t2">{vm.pillars.map((p, i) => <span key={p.id} className="flex items-center gap-1.5"><i aria-hidden className="h-2 w-4 rounded-full" style={{ background: `var(--cat-${i})` }} />{p.name}</span>)}<span>{t("ostr.dashedHint")}</span></p>
    </div>
  );
}

/** Navy overview on Organization and My strategy: unit strategies by state. */
export function OrgStrategyOverview({ vm }: { vm: Vm }) {
  const t = useT();
  const n = (s: string) => vm.units.filter((u) => u.state === s).length;
  const tone = { published: "ok", in_review: "risk", draft: undefined, not_started: "off" } as const;
  return <OverviewStats items={STATES.map((s) => ({ value: n(s), label: t(`ostr.state.${s}`), tone: tone[s] }))} />;
}
