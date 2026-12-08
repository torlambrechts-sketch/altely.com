"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { StatusPill } from "../StatusPill";
import { Button } from "../Button";
import { TextArea } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { cn } from "../cn";
import { saveCharter } from "@/lib/db/deptActions";
import { alignment, pillarOf, companyTarget } from "@/lib/domain/orgStrategy";
import { fmtValue } from "@/lib/domain/format";
import { StatePill, Avatar, allObjectives, canEdit, typeLabel, SupportsSelect, AddObjectiveModal, LifecycleButtons, type Vm, type Unit, type Obj } from "./shared";

const VIEWS = ["alignment", "thread", "onepage"] as const;

/** The unit strategy header (mockup "My strategy · you lead …"): status, version, alignment numbers and the lifecycle buttons. */
export function MyStrategyHeader({ vm, unitId }: { vm: Vm; unitId: string }) {
  const t = useT();
  const u = vm.units.find((x) => x.id === unitId)!;
  const a = alignment(u.objectives, vm.companyObjectives, allObjectives(vm));
  const subs = vm.units.filter((x) => x.parentId === u.id).length;
  return (
    <section data-testid="my-strategy-head" className="mb-5 flex flex-wrap items-center gap-4 rounded-box border border-bd bg-white p-4 shadow-box">
      <Avatar vm={vm} id={u.leadId} size={40} />
      <span className="flex flex-col"><b className="text-[17px] text-ink">{t(vm.leadOf.includes(u.id) ? "ostr.youLead" : "ostr.unitStrategy", { name: u.name })}</b>
        <span className="flex flex-wrap items-center gap-2 text-[13px] text-t2">{typeLabel(t, u)} <StatePill state={u.state} />{u.version ? `v${u.version}` : ""}
          <span>· {t("ostr.supportedN", { n: a.supported.length, of: vm.companyObjectives.length })}</span><span>· {t("ostr.pillarsN", { n: a.pillars.length, of: vm.pillars.length })}</span><span>· {t("ostr.subUnits", { n: subs })}</span></span></span>
      <span className="ml-auto"><LifecycleButtons vm={vm} u={u} /></span>
    </section>
  );
}

/**
 * Strategy › My strategy (mockup MS1 Alignment, MS2 Golden thread, MS3 One page): one unit's strategy next to the company strategy,
 * edited in place by its lead. `?unit=` picks the unit; the default is the unit I lead.
 */
export function MyStrategyView({ vm, unitId }: { vm: Vm; unitId: string }) {
  const t = useT();
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const view = (VIEWS as readonly string[]).includes(params.get("view") ?? "") ? (params.get("view") as (typeof VIEWS)[number]) : "alignment";
  const set = (k: string, v: string | null) => { const q = new URLSearchParams(params); if (v) q.set(k, v); else q.delete(k); router.replace(`${path}?${q}`, { scroll: false }); };
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({});
  const [add, setAdd] = useState<{ supports?: string } | null>(null);
  const u = vm.units.find((x) => x.id === unitId)!;
  const all = allObjectives(vm);
  const ours = u.objectives.filter((o) => (!q || `${o.name} ${o.krs.map((k) => k.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())) && (!f.pillar || pillarOf(o, all) === f.pillar));
  const units = vm.units.filter((x) => vm.isAdmin || vm.leadOf.includes(x.id) || x.id === unitId);
  return (
    <ContentBox boxKey="my-strategy" title={t(`ostr.view.${view}`)} sub={t(`ostr.sub.${view}`)}
      actions={<ViewSwitch label={t("ostr.mine")} options={VIEWS.map((v) => ({ value: v, label: t(`ostr.view.${v}`) }))} value={view} onChange={(v) => set("view", v === "alignment" ? null : v)} />}
      bar={<FilterBar filterSetId="my-strategy" placeholder={t("ostr.searchMine")} q={q} onQ={setQ} values={{ ...f, unit: unitId }} onValues={(v) => { if (v.unit && v.unit !== unitId) set("unit", v.unit); setF({ pillar: v.pillar ?? "" }); }}
        inline={[{ key: "unit", label: t("ostr.unit"), options: units.map((x) => ({ value: x.id, label: x.name })) }, { key: "pillar", label: t("plan.type.pillar"), all: t("ostr.all"), options: vm.pillars.map((p) => ({ value: p.id, label: p.name })) }]}
        count={t("ostr.objN", { n: ours.length })}
        action={canEdit(vm, u.id) ? <Button variant="primary" onClick={() => setAdd({})}>{t("ostr.addObjective")}</Button> : undefined} />}>
      {view === "alignment" && <Alignment vm={vm} u={u} ours={ours} onAdd={(s) => setAdd({ supports: s })} />}
      {view === "thread" && <Thread vm={vm} u={u} ours={ours} onAdd={(s) => setAdd({ supports: s })} />}
      {view === "onepage" && <OnePage vm={vm} u={u} onAdd={(s) => setAdd({ supports: s })} />}
      {add && <AddObjectiveModal vm={vm} u={u} supports={add.supports} onClose={() => setAdd(null)} />}
    </ContentBox>
  );
}

function Kr({ k }: { k: Obj["krs"][number] }) {
  return <span className="flex items-center gap-2 text-[13px]"><span className="rounded bg-[var(--chip-key_result-bg)] px-1.5 text-[11px] font-bold text-[var(--chip-key_result-tx)]">KR</span><span className="flex-1">{k.name}</span><span className="text-t2">{fmtValue(k.baseline, k.unitLabel)} → {fmtValue(k.target, k.unitLabel)}</span></span>;
}

/** MS1 · Alignment: the company strategy read-only on the left; our objectives on the right, each saying what it supports; gaps named. */
function Alignment({ vm, u, ours, onAdd }: { vm: Vm; u: Unit; ours: Obj[]; onAdd: (supports?: string) => void }) {
  const t = useT();
  const { open } = useItem();
  const all = allObjectives(vm);
  const isCo = (id: string) => vm.companyObjectives.some((c) => c.id === id);
  const count = (cid: string) => u.objectives.filter((o) => companyTarget(o, all, isCo) === cid).length;
  const missing = alignment(u.objectives, vm.companyObjectives, all).missing.map((id) => vm.companyObjectives.find((c) => c.id === id)!.name);
  const mine = canEdit(vm, u.id);
  return (
    <div className="grid grid-cols-2 items-start gap-5 pt-3" data-testid="alignment">
      <section aria-label={t("ostr.companyStrategy")} className="flex flex-col gap-3 rounded-box bg-soft p-4">
        <span className="kicker">{t("ostr.companyReadOnly")}</span><p className="m-0 text-[15px] font-semibold text-navy">{vm.company.vision}</p>
        {vm.pillars.map((p) => (
          <div key={p.id} className="flex flex-col gap-1.5"><b className="text-[14px]">{p.name}</b>
            {vm.companyObjectives.filter((c) => c.pillarId === p.id).map((c) => (
              <span key={c.id} data-company={c.name} className="flex items-center justify-between gap-2 rounded-btn bg-white px-3 py-2 text-[13.5px]">
                <button type="button" onClick={() => open(`objective:${c.id}`)} className="text-left hover:text-navy">{c.name}</button>
                {count(c.id) ? <b className="text-navy">{count(c.id)} →</b> : mine ? <button type="button" onClick={() => onAdd(c.id)} className="whitespace-nowrap font-semibold text-navy hover:underline">{t("ostr.support")}</button> : null}
              </span>))}
          </div>))}
      </section>
      <section aria-label={t("ostr.ourStrategy")} className="flex flex-col gap-3">
        <span className="kicker">{t(mine ? "ostr.ourEditing" : "ostr.ourStrategyK")}</span>
        {missing.length > 0 && <p className="m-0 rounded-btn px-3 py-2 text-[13.5px]" style={{ background: "var(--st-risk-bg)", color: "var(--st-risk-tx)" }}>{t("ostr.gaps", { n: missing.length, unit: u.name, list: missing.join(" · ") })}</p>}
        {ours.filter((o) => !o.runTheBusiness).map((o) => (
          <article key={o.id} data-our={o.name} className="flex flex-col gap-1.5 rounded-box border border-bd bg-white p-3 shadow-box">
            <span className="flex items-center gap-2"><span className="rounded bg-[var(--chip-objective-bg)] px-1.5 text-[11px] font-bold text-[var(--chip-objective-tx)]">{t("ostr.obj")}</span>
              <button type="button" onClick={() => open(`objective:${o.id}`)} className="flex-1 text-left font-semibold hover:text-navy">{o.name}</button><Avatar vm={vm} id={o.ownerId} size={20} /><StatusPill status={o.status} dot label={t(`status.${o.status}`)} /></span>
            <span className="flex items-center gap-1.5 text-[13px] text-t2">↖ {t("ostr.supports")} <SupportsSelect vm={vm} u={u} o={o} /></span>
            {o.krs.map((k) => <Kr key={k.id} k={k} />)}
          </article>))}
        {ours.some((o) => o.runTheBusiness) && <section className="rounded-box border border-dashed border-ibd p-3"><span className="kicker">{t("ostr.rtbK")}</span>{ours.filter((o) => o.runTheBusiness).map((o) => <p key={o.id} className="m-0 mt-1 text-[14px]">{o.name}</p>)}</section>}
      </section>
    </div>
  );
}

/** MS2 · Golden thread: one row per objective of ours — pillar → company objective → our objective → key results → teams delivering. */
function Thread({ vm, u, ours, onAdd }: { vm: Vm; u: Unit; ours: Obj[]; onAdd: (supports?: string) => void }) {
  const t = useT();
  const { open } = useItem();
  const all = allObjectives(vm);
  const isCo = (id: string) => vm.companyObjectives.some((c) => c.id === id);
  const subs = vm.units.filter((x) => x.parentId === u.id);
  const missing = alignment(u.objectives, vm.companyObjectives, all).missing.map((id) => vm.companyObjectives.find((c) => c.id === id)!);
  const cell = "border-b border-bd-2 px-2 py-2.5 align-top";
  return (
    <div className="overflow-x-auto pt-3" data-testid="thread">
      <table className="w-full border-collapse text-[13.5px]">
        <thead><tr className="border-b border-bd">{["pillar", "companyObj", "ourObj", "ourKrs", "teams"].map((h) => <th key={h} className="px-2 py-2 text-left"><span className="kicker">{t(`ostr.th.${h}`)}</span></th>)}</tr></thead>
        <tbody>
          {ours.filter((o) => !o.runTheBusiness).map((o) => {
            const p = vm.pillars.find((x) => x.id === pillarOf(o, all));
            const c = vm.companyObjectives.find((x) => x.id === companyTarget(o, all, isCo));
            const teams = subs.filter((s) => s.objectives.some((so) => so.supportsId === o.id));
            return (
              <tr key={o.id} data-thread={o.name}>
                <td className={cell}>{p ? <><b className="block">{p.name}</b><span className="text-[12px] text-t2">{p.progress}% · {t(`status.${p.status}`)}</span></> : "—"}</td>
                <td className={cell}>{c ? <><button type="button" onClick={() => open(`objective:${c.id}`)} className="block text-left hover:text-navy">{c.name}</button><span className="text-[12px] text-t2">{vm.people[c.ownerId ?? ""]?.name} · {c.progress}%</span></> : <span className="text-[12.5px]" style={{ color: "var(--st-risk-tx)" }}>{t("ostr.noCompany")}</span>}</td>
                <td className={cell}><span className="flex flex-col gap-1"><button type="button" onClick={() => open(`objective:${o.id}`)} className="text-left font-semibold hover:text-navy">{o.name}</button>
                  <span className="flex items-center gap-1.5"><Avatar vm={vm} id={o.ownerId} size={18} /><StatusPill status={o.status} dot label={`${t(`status.${o.status}`)} · ${o.progress}%`} /></span>
                  {canEdit(vm, u.id) && <SupportsSelect vm={vm} u={u} o={o} />}</span></td>
                <td className={cell}>{o.krs.map((k) => <span key={k.id} className="block">{k.name} <span className="text-t2">{fmtValue(k.current, k.unitLabel)}/{fmtValue(k.target, k.unitLabel)}</span></span>)}</td>
                <td className={cell}><span className="flex flex-col gap-1">{(teams.length ? teams : [u]).map((s) => <span key={s.id} className="flex items-center gap-1.5"><Avatar vm={vm} id={s.leadId} size={18} />{s.name}<StatePill state={s.state} /></span>)}</span></td>
              </tr>
            );
          })}
          {missing.length > 0 && (
            <tr data-thread="missing"><td colSpan={5} className={cn(cell, "bg-[var(--bg)]")}><b className="block">{t("ostr.notSupported")}</b><span className="text-t2">{missing.map((m) => m.name).join(" · ")}</span>
              {canEdit(vm, u.id) && <button type="button" onClick={() => onAdd(missing[0]!.id)} className="ml-3 font-semibold text-navy hover:underline">{t("ostr.addSupporting")}</button>}</td></tr>
          )}
          {ours.filter((o) => o.runTheBusiness).map((o) => <tr key={o.id}><td colSpan={5} className={cell}><span className="kicker mr-2">{t("ostr.rtb")}</span>{o.name} <span className="text-t2">· {t("ostr.rtbNote")}</span></td></tr>)}
        </tbody>
      </table>
    </div>
  );
}

/** MS3 · One page: inherited company strategy, our purpose (editable), what we won't do, our KPIs, then per pillar "Company asks" next to "Our answer", and the units under us. */
function OnePage({ vm, u, onAdd }: { vm: Vm; u: Unit; onAdd: (supports?: string) => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const all = allObjectives(vm);
  const mine = canEdit(vm, u.id);
  const people = new Set([u.leadId, ...u.objectives.map((o) => o.ownerId)].filter(Boolean));
  const kpis = vm.kpis.filter((k) => k.ownerId && people.has(k.ownerId)).slice(0, 4);
  const subs = vm.units.filter((x) => x.parentId === u.id);
  return (
    <div className="flex flex-col gap-4 pt-3" data-testid="onepage">
      <section className="rounded-box bg-soft p-4"><span className="kicker">{t("ostr.inherited", { name: vm.company.name })}</span><p className="m-0 mt-1 text-[15px] font-semibold text-navy">{vm.company.vision}</p></section>
      <div className="grid grid-cols-3 gap-4">
        <section className="flex flex-col gap-1.5 rounded-box border border-bd p-4"><span className="kicker">{t(mine ? "ostr.purposeEditing" : "ostr.purpose")}</span>
          {mine ? <TextArea aria-label={t("ostr.purpose")} rows={3} defaultValue={u.purpose} key={u.id} onBlur={(e) => e.target.value !== u.purpose && run(() => saveCharter(slug, u.id, e.target.value))} /> : <p className="m-0 text-[14.5px]">{u.purpose || "—"}</p>}</section>
        <section className="flex flex-col gap-1.5 rounded-box border border-bd p-4"><span className="kicker">{t("ostr.weWillNot")}</span><p className="m-0 text-[14.5px]">{u.notFor || "—"}</p></section>
        <section className="flex flex-col gap-1.5 rounded-box border border-bd p-4"><span className="kicker">{t("ostr.ourKpis")}</span>
          {kpis.length ? kpis.map((k) => <button key={k.id} type="button" onClick={() => open(`kpi:${k.id}`)} className="flex justify-between gap-2 text-left text-[14px] hover:text-navy"><span>{k.name}</span><b>{fmtValue(k.value, k.unitLabel)} / {fmtValue(k.target, k.unitLabel)}</b></button>) : <p className="m-0 text-[14px] text-t2">—</p>}</section>
      </div>
      {vm.pillars.map((p) => {
        const asks = vm.companyObjectives.filter((c) => c.pillarId === p.id);
        const answer = u.objectives.filter((o) => !o.runTheBusiness && pillarOf(o, all) === p.id);
        return (
          <section key={p.id} data-pillar={p.name} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-4 rounded-box border border-bd p-4">
            <div className="flex flex-col gap-1.5"><b className="text-[15px]">{p.name}</b><span className="kicker">{t("ostr.companyAsks")}</span>{asks.map((c) => <span key={c.id} className="text-[13.5px]">{c.name}</span>)}</div>
            <div className="flex flex-col gap-1.5"><span className="kicker">{t("ostr.ourAnswer")}</span>
              {answer.map((o) => <div key={o.id} className="flex flex-col gap-0.5 rounded-btn bg-soft p-2"><span className="flex items-center gap-2"><button type="button" onClick={() => open(`objective:${o.id}`)} className="flex-1 text-left font-semibold hover:text-navy">{o.name}</button><Avatar vm={vm} id={o.ownerId} size={18} /></span>
                {o.krs.slice(0, 1).map((k) => <span key={k.id} className="text-[12.5px] text-t2">KR {k.name} · {fmtValue(k.target, k.unitLabel)}</span>)}</div>)}
              {mine && <button type="button" onClick={() => onAdd(asks[0]?.id)} className="self-start rounded-btn border border-dashed border-ibd px-3 py-1.5 text-[13px] font-semibold text-navy">{t("ostr.addAnswer")}</button>}
            </div>
          </section>
        );
      })}
      <section className="flex flex-col gap-2 rounded-box border border-bd p-4"><span className="kicker">{t("ostr.underUs")}</span>
        {subs.map((s) => <div key={s.id} data-sub={s.name} className="flex flex-wrap items-center gap-2 text-[13.5px]"><Avatar vm={vm} id={s.leadId} size={20} /><b>{s.name}</b><StatePill state={s.state} /><span className="text-t2">{typeLabel(t, s)}</span>
          {s.objectives.map((o) => <span key={o.id} className="text-t2">· ↑ {o.name}{o.supportsId ? ` ${t("ostr.supportsX", { name: all.find((x) => x.id === o.supportsId)?.name ?? "" })}` : ""}</span>)}</div>)}
        {!subs.length && <p className="m-0 text-[13.5px] text-t2">{t("ostr.noSubs")}</p>}
      </section>
    </div>
  );
}
