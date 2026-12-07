"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { ViewSwitch } from "../ViewSwitch";
import { Timeline } from "../Timeline";
import { DataTable } from "../DataTable";
import { IconButton } from "../IconButton";
import { PersonAvatar } from "../PersonAvatar";
import { StatusPill } from "../StatusPill";
import { Button } from "../Button";
import { OverviewRow, OverviewPanel } from "../overview/OverviewBox";
import { BarList, MiniList } from "../overview/Charts";
import { decideGate } from "@/lib/db/workActions";
import { STATUSES } from "@/lib/domain/enums";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { shiftWorkspace } from "@/lib/db/portfolioActions";
import { WORKSPACE_STAGES } from "@/lib/domain/enums";
import type { PortfolioVM } from "@/lib/db/portfolio";

const mon = (m: string) => new Date(`${m}-01`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" });

type Item = PortfolioVM["items"][number];
const DOTS = ["scope", "time", "budget", "people"] as const;
const short = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }) : "");

/** Portfolio overview (prototype ov portfolio): by stage, by status, gates waiting for a decision. */
export function PortfolioOverview({ vm }: { vm: PortfolioVM }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const ns = (s: string) => vm.items.filter((w) => w.stage === s).length, nt = (s: string) => vm.items.filter((w) => w.status === s).length;
  const ms = Math.max(1, ...WORKSPACE_STAGES.map(ns)), mt = Math.max(1, ...STATUSES.map(nt));
  const gates = vm.items.filter((w) => w.gate);
  return (
    <OverviewRow>{[
      <OverviewPanel key="st" title={t("pf.ov.stage")}><BarList rows={WORKSPACE_STAGES.map((s) => ({ id: s, name: t(`pf.stage.${s}`), value: (ns(s) / ms) * 100, text: String(ns(s)), color: "var(--white)" }))} /></OverviewPanel>,
      <OverviewPanel key="ss" title={t("pf.ov.status")}><BarList rows={STATUSES.map((s) => ({ id: s, name: t(`status.${s}`), value: (nt(s) / mt) * 100, text: String(nt(s)), color: s === "on_track" ? "var(--ov-good)" : s === "at_risk" ? "var(--ov-warn)" : "var(--ov-off)" }))} /></OverviewPanel>,
      <OverviewPanel key="g" title={t("pf.ov.gates")}>{gates.length ? <MiniList items={gates.map((w) => ({ key: w.id, name: t(`pf.gate.${w.gate!.phase}`), meta: w.name, color: "var(--ov-warn)" }))} onOpen={(id) => router.push(`/${slug}/work/workspaces/${id}`)} /> : <p className="m-0 text-[13.5px] text-on-navy-2">{t("pf.ov.noGates")}</p>}</OverviewPanel>,
    ]}</OverviewRow>
  );
}

/** Portfolio (prototype vPortfolio, pfApprovals, pfRoad, pfCapView): gates waiting for approval, the Roadmap in priority order and Capacity. */
export function PortfolioView({ vm, includeProposed }: { vm: PortfolioVM; includeProposed: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  const query = useSearchParams();
  const [view, setView] = useState("road");
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>({ proposed: includeProposed ? "1" : "" });
  const onValues = (v: FilterValues) => {
    setF(v);
    const p = new URLSearchParams(query.toString());
    if (v.proposed === "1") p.delete("proposed"); else p.set("proposed", "out");
    router.replace(`?${p.toString()}`);
  };
  const items = vm.items.filter((w) => (!f.stage || w.stage === f.stage) && (!f.type || w.type === f.type) && (!f.owner || w.ownerId === f.owner) && (!q || w.name.toLowerCase().includes(q.toLowerCase())));
  const gates = vm.items.filter((w) => w.gate);
  const fitText = (w: Item) =>
    w.state === "skip" ? t(`pf.stage.${w.stage}`)
      : w.state === "over" ? t("pf.over", { list: w.issues.filter((i) => !i.role).map((i) => `${i.who} ${mon(i.month)}`).join(", ") })
      : w.state === "hire" ? t("pf.hire", { list: w.issues.map((i) => i.who).join(", ") })
      : t("pf.fits");
  const tone = (v: number, cap: number, role: boolean) => (!v ? "" : role || v > cap ? "off" : v > cap * 0.85 ? "risk" : "on");
  const dotTitle = (w: Item) => DOTS.map((k) => `${t(`pf.h.${k}`)}: ${t(`pf.h.${k}.${w.health[k].tone}`, { slip: w.health.time.slip, late: w.health.time.late, over: w.health.budget.over, f: w.health.budget.forecast, b: w.health.budget.approved })}`).join("\n");
  const owners = [...new Set(vm.items.map((w) => w.ownerId).filter((x): x is string => !!x))];
  let top = 0;
  return (
    <ContentBox boxKey="portfolio" title={t("pf.box")} sub={t(`pf.view.${view}`)}
      actions={<ViewSwitch label={t("pf.box")} options={[{ value: "road", label: t("pf.view.road") }, { value: "cap", label: t("pf.view.cap") }]} value={view} onChange={setView} />}
      bar={<FilterBar filterSetId="portfolio" placeholder={t("pf.search")} q={q} onQ={setQ} values={f} onValues={onValues}
        inline={[{ key: "owner", label: t("pf.owner"), all: t("sp.everyone"), options: owners.map((o) => ({ value: o, label: vm.people[o]?.name ?? "" })) }]}
        toggles={[{ key: "proposed", label: t("pf.proposedToggle") }]}
        filters={[{ key: "stage", label: t("pf.stage"), options: WORKSPACE_STAGES.map((s) => ({ value: s, label: t(`pf.stage.${s}`) })) }, { key: "type", label: t("pf.typeF"), options: ["programme", "project"].map((x) => ({ value: x, label: t(`pf.type.${x}`) })) }]}
        count={gates.length ? t("pf.countGates", { n: items.length, g: gates.length }) : t("ws.count", { n: items.length })}
        action={<Link prefetch={false} href={`/${slug}/work/workspaces`} className="inline-flex h-9 items-center rounded-btn bg-navy px-3.5 text-[14.5px] font-semibold text-white hover:opacity-90">{t("ws.new")}</Link>} />}>
      {view === "road" && gates.length > 0 && (
        <section aria-label={t("pf.waiting")} data-testid="pf-approvals" className="mb-4 mt-3 rounded-box border border-bd p-4">
          <div className="mb-1 flex items-center justify-between"><h3 className="m-0 text-[17px] font-bold text-navy">{t("pf.waiting")}</h3><span className="text-[13px] text-t2">{t("pf.gatesN", { n: gates.length })}</span></div>
          {gates.map((w) => (
            <div key={w.id} data-gate={w.name} className="flex items-center gap-3 border-b border-bd-2 py-2.5 last:border-b-0">
              <span aria-hidden className="grid h-7 w-7 place-items-center rounded-md bg-navy text-[11px] font-bold text-white">{w.code}</span>
              <Link href={`/${slug}/work/workspaces/${w.id}`} className="font-semibold text-ink hover:text-navy">{w.name}</Link>
              <b className="text-[13.5px]">◆ {t(`pf.gate.${w.gate!.phase}`)}</b>
              <span className="flex-1 text-[13px] text-t2">{t("pf.requested", { by: vm.people[w.gate!.requestedBy ?? ""]?.name ?? "—", date: short(w.gate!.requestedAt), approver: vm.people[w.gate!.approverId ?? ""]?.name ?? "—" })}</span>
              {(vm.canApprove || w.gate!.approverId === vm.me) && <><Button onClick={() => run(() => decideGate(slug, w.id, false))}>{t("pf.sendBack")}</Button><Button variant="primary" onClick={() => run(() => decideGate(slug, w.id, true))}>{t("pf.approve")}</Button></>}
            </div>))}
        </section>
      )}
      {view === "road" && (
        <Timeline label={t("pf.view.road")} today={vm.today} labelWidth={600}
          head={<span className="grid grid-cols-[28px_minmax(0,1fr)_96px_150px] gap-2"><span>#</span><span>{t("pf.col.item")}</span><span>{t("pf.col.health")}</span><span>{t("pf.col.capacity")}</span></span>}
          rows={items.map((w) => ({
            id: w.id, depth: w.parentId ? 1 : 0, start: w.start, due: w.end, status: w.tone, striped: w.stage === "proposed",
            baseline: w.baselineEnd ? { start: w.start, due: w.baselineEnd } : undefined, marks: w.milestones.filter((m) => !m.done).map((m) => ({ date: m.date, label: `${m.name} · ${short(m.date)}` })),
            label: (
              <span className="grid min-w-0 flex-1 grid-cols-[28px_minmax(0,1fr)_96px_150px] items-center gap-2" data-portfolio={w.name} data-fit={w.state}>
                <b className="text-center text-[14px] text-navy">{w.parentId ? "" : ++top}</b>
                <span className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded bg-navy text-[10px] font-bold text-white">{w.code}</span>
                  <span className="flex min-w-0 flex-col"><Link href={`/${slug}/work/workspaces/${w.id}`} className="truncate font-semibold text-ink hover:text-navy">{w.name}</Link>
                    <span className="truncate text-[12px] text-mut"><span className="font-bold uppercase">{t(`pf.type.${w.type}`)}</span> · {t(`pf.stage.${w.stage}`)} · {vm.people[w.ownerId ?? ""]?.name}{w.initiative ? ` · ↗ ${w.initiative}` : ""}</span></span>
                  <IconButton icon="chevron-left" label={`${t("pf.earlier")} ${w.name}`} onClick={() => run(() => shiftWorkspace(slug, w.id, -1))} />
                  <IconButton icon="chevron-right" label={`${t("pf.later")} ${w.name}`} onClick={() => run(() => shiftWorkspace(slug, w.id, 1))} />
                </span>
                <span className="flex gap-1" title={dotTitle(w)} data-health={DOTS.map((k) => w.health[k].tone).join(",")}>{DOTS.map((k) => <i key={k} role="img" aria-label={`${t(`pf.h.${k}`)}: ${t(`pf.tone.${w.health[k].tone}`)}`} className="h-2.5 w-5 rounded-sm" style={{ background: `var(--st-${w.health[k].tone}-dot)` }} />)}</span>
                <span className="truncate rounded px-2 py-0.5 text-[12px] font-semibold" style={{ background: `var(--st-${w.state === "over" ? "off" : w.state === "hire" ? "risk" : w.state === "fit" ? "on" : "ns"}-bg)`, color: `var(--st-${w.state === "over" ? "off" : w.state === "hire" ? "risk" : w.state === "fit" ? "on" : "ns"}-tx)` }}>{fitText(w)}</span>
              </span>
            ),
          }))} />
      )}
      {view === "cap" && (
        <DataTable label={t("pf.view.cap")} rows={vm.load} rowKey={(r) => r.id} columns={[
          { key: "p", header: t("pf.person"), cell: (r) => (
            <span className="flex items-center gap-2" data-person={r.name}>
              {r.role ? <StatusPill status="at_risk" label={t("pf.role")} /> : vm.people[r.id] && <PersonAvatar initials={vm.people[r.id]!.initials} color={vm.people[r.id]!.color} size={24} />}
              <span className="flex flex-col"><b className="font-semibold">{r.name}</b><span className="text-[12.5px] text-mut">{r.role ? t("pf.unfilled") : t("pf.capacity", { n: r.cap })}</span></span>
            </span>
          ) },
          ...vm.months.map((m) => ({ key: m, header: mon(m), align: "center" as const, cell: (r: PortfolioVM["load"][number]) => {
            const v = r.months[m] ?? 0;
            const k = tone(v, r.cap, r.role);
            return v ? <span data-load={`${r.name} ${m}`} data-over={k === "off"} className="inline-block min-w-10 rounded px-1.5 py-0.5 font-semibold" style={{ background: `var(--st-${k}-bg)`, color: `var(--st-${k}-tx)` }}>{v}</span> : null;
          } })),
        ]} />
      )}
    </ContentBox>
  );
}
