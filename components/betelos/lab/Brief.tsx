"use client";
import { useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { ContentBox } from "../ContentBox";
import { ViewSwitch } from "../ViewSwitch";
import { FilterBar } from "../FilterBar";
import { OutlineTree, type OutlineNode } from "../OutlineTree";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Icon } from "../Icon";
import { OverviewPanel, OverviewRow } from "../overview/OverviewBox";
import { HealthDonut, PlanActualBars } from "../charts/SpendCharts";
import { decide } from "@/lib/db/strategyActions";
import { AGENT_QUESTIONS, briefAnswers, eur, willMiss, type AgentQuestion, type SpendHealth } from "@/lib/domain/brief";
import type { BriefVM } from "@/lib/db/brief";
import type { Status } from "@/lib/domain/enums";

export const BRIEF_VIEWS = ["brief", "portfolios", "decisions"] as const;
type View = (typeof BRIEF_VIEWS)[number];
type Pick = { view?: View; money?: string };
/** The navy box's links drive the board below (same page). */
export const briefPick = (p: Pick) => window.dispatchEvent(new CustomEvent("brief:pick", { detail: p }));
/** Opens the portfolio agent with a ready-made question. */
const ask = (q: AgentQuestion) => window.dispatchEvent(new CustomEvent("brief:ask", { detail: q }));

const HEALTH_TONE: Record<SpendHealth, Status> = { on_plan: "on_track", watch: "at_risk", at_risk: "off_track" };
const HEALTH_COLOR: Record<SpendHealth, string> = { on_plan: "var(--st-on-dot)", watch: "var(--st-risk-dot)", at_risk: "var(--st-off-dot)" };
const month = (m: string | null, style: "long" | "short" = "long") => (m ? new Date(`${m}-15`).toLocaleDateString("en-GB", { month: style, year: style === "long" ? "numeric" : undefined }) : "—");
const pct = (v: number) => `${v > 0 ? "+" : ""}${v}%`;

function useAnswers(vm: BriefVM) {
  return briefAnswers(vm.initiatives, vm.pillars, vm.decisions.length);
}

/** The navy box: four answers first — are we on track, where is money at risk, what needs me, what needs a look — each with a link to the detail. */
export function BriefAnswers({ vm }: { vm: BriefVM }) {
  const t = useT();
  const { open } = useItem();
  const a = useAnswers(vm);
  const link = (label: string, onClick: () => void) => <button type="button" onClick={onClick} className="font-semibold text-white underline-offset-2 hover:underline">{label} →</button>;
  const big = "text-[26px] font-bold leading-tight";
  const text = "m-0 text-[14px] leading-snug text-on-navy-2";
  return (
    <div data-testid="brief-answers">
      <OverviewRow>
        <OverviewPanel title={t("brief.q.track")} footer={link(t("brief.q.trackGo"), () => briefPick({ view: "portfolios", money: "" }))}>
          <b className={big}>{t("brief.a.track", { n: a.onPlan, total: a.total })}</b>
          <p className={text}>{t("brief.a.trackSub", { m: month(vm.through, "short"), pillar: a.riskPillar?.name ?? "—" })}</p>
        </OverviewPanel>
        <OverviewPanel title={t("brief.q.money")} footer={link(t("brief.q.moneyGo", { n: a.under.length }), () => briefPick({ view: "portfolios", money: "under" }))}>
          <b className={big}>{eur(a.atRisk)}</b>
          <p className={text}>{a.under[0] ? t("brief.a.moneySub", { n: a.under.length, name: a.under[0].name, v: eur(a.under[0].money.shortfall) }) : t("brief.a.moneyNone")}</p>
        </OverviewPanel>
        <OverviewPanel title={t("brief.q.me")} footer={link(t("brief.q.meGo"), () => briefPick({ view: "decisions" }))}>
          <b className={big}>{t("brief.a.me", { n: a.decisions })}</b>
          <p className={`${text} line-clamp-3`}>{vm.decisions.slice(0, 3).map((d) => d.title).join("; ") || t("brief.a.meNone")}</p>
        </OverviewPanel>
        <OverviewPanel title={t("brief.q.look")} footer={a.look ? link(t("brief.q.lookGo"), () => open(`initiative:${a.look!.id}`)) : undefined}>
          <b className={big}>{a.look?.name ?? "—"}</b>
          {a.look && <p className={text}>{t("brief.a.lookSub", { m: month(vm.through, "long"), v: pct(a.look.money.variance), a: eur(a.look.money.actual), p: eur(a.look.money.planToDate) })}</p>}
        </OverviewPanel>
      </OverviewRow>
    </div>
  );
}

/** The board: Brief (spend, health, the agent's read, questions) · Portfolios (every pillar and its initiatives against plan) · Decisions. */
export function BriefBoard({ vm }: { vm: BriefVM }) {
  const t = useT();
  const [view, setView] = useState<View>("brief");
  const [moneyF, setMoneyF] = useState("");
  const [q, setQ] = useState("");
  const [asked, setAsked] = useState<AgentQuestion | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const v = p.get("view") as View | null; if (v && BRIEF_VIEWS.includes(v)) setView(v);
    setMoneyF(p.get("money") ?? "");
    const onPick = (e: Event) => {
      const d = (e as CustomEvent<Pick>).detail;
      if (d.view) setView(d.view);
      if (d.money !== undefined) setMoneyF(d.money);
      document.querySelector('[data-box="lab-brief"]')?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const onAsk = (e: Event) => setAsked((e as CustomEvent<AgentQuestion>).detail);
    window.addEventListener("brief:pick", onPick); window.addEventListener("brief:ask", onAsk);
    return () => { window.removeEventListener("brief:pick", onPick); window.removeEventListener("brief:ask", onAsk); };
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    p.set("view", view); if (moneyF) p.set("money", moneyF); else p.delete("money");
    window.history.replaceState(null, "", `${window.location.pathname}?${p}`);
  }, [view, moneyF]);
  const options = BRIEF_VIEWS.map((v) => ({ value: v, label: v === "decisions" ? t("brief.view.decisionsN", { n: vm.decisions.length }) : t(`brief.view.${v}`) }));
  const bar = view === "portfolios" ? (
    <FilterBar filterSetId="brief" placeholder={t("brief.search")} q={q} onQ={setQ} values={{ money: moneyF }} onValues={(v) => setMoneyF(v.money ?? "")}
      inline={[{ key: "money", label: t("brief.f.money"), menu: true, all: t("brief.f.all"), options: (["under", "over", "on_plan"] as const).map((x) => ({ value: x, label: t(`brief.f.${x}`) })) }]} />
  ) : undefined;
  return (
    <>
      <ContentBox boxKey="lab-brief" title={t(`brief.view.${view}`)} sub={t("brief.through", { m: month(vm.through) })}
        actions={<ViewSwitch label={t("brief.views")} value={view} onChange={(v) => setView(v as View)} options={options} />} bar={bar}>
        {view === "brief" ? <BriefView vm={vm} /> : view === "portfolios" ? <Portfolios vm={vm} q={q} money={moneyF} /> : <Decisions vm={vm} />}
      </ContentBox>
      <AgentAnswer vm={vm} q={asked} onClose={() => setAsked(null)} />
    </>
  );
}

/** A white card inside the board. */
function Panel({ title, aside, children, testId, className }: { title: string; aside?: React.ReactNode; children: React.ReactNode; testId?: string; className?: string }) {
  return (
    <section data-testid={testId} className={`flex min-w-0 flex-col gap-3 rounded-box border border-bd bg-white p-4 ${className ?? ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="m-0 text-[16px] font-bold text-navy">{title}</h3>{aside}</div>
      {children}
    </section>
  );
}
const Legend = ({ items }: { items: [string, string][] }) => (
  <span className="flex items-center gap-4 text-[13px] text-t2">{items.map(([c, l]) => <span key={l} className="flex items-center gap-1.5"><i aria-hidden className="h-2.5 w-2.5 rounded-full" style={{ background: c }} />{l}</span>)}</span>
);

function BriefView({ vm }: { vm: BriefVM }) {
  const t = useT();
  const { open } = useItem();
  const a = useAnswers(vm);
  const under = [...a.under].sort((x, y) => x.money.variance - y.money.variance)[0];
  const chip = "inline-flex items-center gap-1.5 rounded-full border border-bd bg-white px-3.5 py-1.5 text-[14px] text-ink hover:border-navy hover:bg-sel";
  return (
    <div className="flex flex-col gap-4 py-2" data-testid="brief-view">
      <div className="grid grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)] gap-4">
        <Panel title={t("brief.spend")} testId="brief-spend" aside={<Legend items={[["var(--track)", t("brief.plan")], ["var(--cat-0)", t("brief.actual")], ["var(--st-off-dot)", t("brief.overPlan")]]} />}>
          <PlanActualBars label={t("brief.spend")} rows={vm.spend.map((m) => ({ key: m.month, label: month(m.month, "short"), plan: m.plan, actual: m.actual,
            title: t(m.actual == null ? "brief.tipPlan" : "brief.tip", { m: month(m.month, "short"), p: eur(m.plan), a: eur(m.actual ?? 0) }) }))} />
          <p className="m-0 text-[13px] text-t2">{t("brief.spendNote", { m: month(vm.through, "short") })}</p>
        </Panel>
        <Panel title={t("brief.health")} testId="brief-health">
          <HealthDonut label={t("brief.health")} total={a.total} center={t("brief.initiatives")} onPick={(k) => briefPick({ view: "portfolios", money: k === "on_plan" ? "on_plan" : k === "watch" ? "" : "under" })}
            segments={a.health.map((h) => ({ key: h.health, label: t(`brief.health.${h.health}`), n: h.n, color: HEALTH_COLOR[h.health] }))} />
        </Panel>
      </div>
      <Panel title={t("brief.agent")} testId="brief-read" aside={<span className="mr-auto rounded-full bg-sel px-2.5 py-0.5 text-[13px] font-semibold text-navy">{t("brief.agentRead")}</span>}>
        <p className="m-0 text-[16px] text-ink">{t("brief.read", { n: a.onPlan, total: a.total, m: month(vm.through, "short"), pillar: a.riskPillar?.name ?? "—", d: a.decisions })}</p>
        <div className="flex flex-wrap gap-2">
          {under && <button type="button" className={chip} onClick={() => open(`initiative:${under.id}`)}><b>{t("brief.chip.under")}</b>{under.name}<Icon name="arrow-up-right" size={14} /></button>}
          {a.over[0] && <button type="button" className={chip} onClick={() => open(`initiative:${a.over[0]!.id}`)}><b>{t("brief.chip.over")}</b>{a.over[0].name}<Icon name="arrow-up-right" size={14} /></button>}
          {vm.decisions[0] && <button type="button" className={chip} onClick={() => briefPick({ view: "decisions" })}><b>{t("brief.chip.waiting")}</b>{vm.decisions[0].title}<Icon name="arrow-up-right" size={14} /></button>}
        </div>
      </Panel>
      <Panel title={t("brief.ask")} testId="brief-ask" aside={<span className="mr-auto text-[13.5px] text-t2">{t("brief.askSub")}</span>}>
        <div className="flex flex-wrap gap-2">
          {AGENT_QUESTIONS.map((x) => <button key={x} type="button" data-question={x} className={chip} onClick={() => ask(x)}>{t(`brief.question.${x}`)}<Icon name="arrow-up-right" size={14} /></button>)}
        </div>
      </Panel>
    </div>
  );
}

/** Every portfolio (pillar) against plan; its initiatives below, each opening the drawer (outcomes, money). */
function Portfolios({ vm, q, money }: { vm: BriefVM; q: string; money: string }) {
  const t = useT();
  const person = (id: string | null) => vm.people.find((p) => p.id === id);
  const hit = (i: BriefVM["initiatives"][number]) => (!q || i.name.toLowerCase().includes(q.toLowerCase()))
    && (!money || (money === "under" ? i.money.variance < -10 : money === "over" ? i.money.variance > 10 : i.money.health === "on_plan"));
  const fig = (actual: number, plan: number, bold?: boolean) => <span className="whitespace-nowrap tabular-nums">{bold ? <b>{eur(actual)}</b> : eur(actual)} <span className="text-t2">/ {eur(plan)}</span></span>;
  const nodes: OutlineNode[] = [];
  for (const p of vm.pillars) {
    const mine = vm.initiatives.filter((i) => i.pillarId === p.id && hit(i));
    if (!mine.length && (q || money)) continue;
    const used = p.money.planToDate ? Math.round((p.money.actual / p.money.planToDate) * 100) : 0;
    const tone = HEALTH_TONE[p.money.health];
    nodes.push({ id: p.id, parentId: null, depth: 0, itemKey: `pillar:${p.id}`,
      label: <span className="flex flex-col"><b className="text-[15.5px]">{p.name}</b><span className="text-[13px] text-t2">{person(p.ownerId)?.name ?? "—"} · {t("brief.nIni", { n: vm.initiatives.filter((i) => i.pillarId === p.id).length })}</span></span>,
      cells: [fig(p.money.actual, p.money.planToDate, true),
        <span key="b" className="flex flex-col gap-1"><ProgressBar value={Math.min(100, used)} status={tone} width={140} label={t("brief.ofPlan", { p: used })} /><span className="text-[13px] text-t2">{t("brief.ofPlan", { p: used })}</span></span>,
        <StatusPill key="s" status={tone} dot label={t(`brief.health.${p.money.health}`)} />] });
    for (const i of mine) nodes.push({ id: i.id, parentId: p.id, depth: 1, itemKey: `initiative:${i.id}`,
      label: <span className="flex items-center gap-2.5"><span className="rounded px-1.5 py-px text-[11px] font-bold" style={{ background: "var(--chip-initiative-bg)", color: "var(--chip-initiative-tx)" }}>{t("sb.chip.initiative")}</span>
        <span className="flex flex-col"><b className="text-[14.5px]">{i.name}</b><span className="text-[13px] text-t2">{person(i.ownerId)?.name ?? "—"}</span></span></span>,
      cells: [fig(i.money.actual, i.money.planToDate),
        <span key="v" data-variance={i.money.variance} className="text-[14px]" style={{ color: i.money.health === "at_risk" ? "var(--st-off-tx)" : "var(--t2)" }}>{t("brief.vsPlan", { v: pct(i.money.variance).replace("%", "") })}</span>,
        <StatusPill key="s" status={i.tone} dot label={t(`iniStatus.${i.status}`)} />] });
  }
  return <div data-testid="brief-portfolios"><OutlineTree label={t("brief.view.portfolios")} nodes={nodes} headers={[t("brief.col.portfolio"), t("brief.col.money"), t("brief.col.plan"), t("brief.col.status")]}
    branches={{ label: t("plan.branches"), expand: t("plan.expandAll"), collapse: t("plan.collapsePillars") }} branchesInHeader /></div>;
}

/** Open decisions: who asked, the votes so far, approve or reject (toast with Undo). */
function Decisions({ vm }: { vm: BriefVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const person = (id: string | null) => vm.people.find((p) => p.id === id);
  type R = BriefVM["decisions"][number];
  return (
    <div data-testid="brief-decisions" className="py-2">
      {vm.decisions.length ? <DataTable<R> label={t("brief.view.decisions")} rows={vm.decisions} rowKey={(d) => d.id} itemKey={(d) => d.link}
        columns={[
          { key: "title", header: t("brief.col.decision"), cell: (d) => <b className="text-[14.5px]">{d.title}</b> },
          { key: "by", header: t("brief.col.by"), cell: (d) => { const p = person(d.proposedBy); return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; } },
          { key: "votes", header: t("brief.col.votes"), cell: (d) => { const v = Object.values(d.votes); return t("brief.votes", { f: v.filter((x) => x === "for").length, a: v.filter((x) => x === "against").length }); } },
          { key: "act", header: "", align: "right", cell: (d) => vm.canDecide ? <span className="flex justify-end gap-2">
            <Button onClick={() => run(() => decide(slug, d.id, "rejected"))}>{t("brief.reject")}</Button>
            <Button variant="primary" onClick={() => run(() => decide(slug, d.id, "approved"))}>{t("brief.approve")}</Button></span> : null },
        ]} /> : <p className="m-0 py-6 text-center text-[14.5px] text-mut">{t("brief.noDecisions")}</p>}
    </div>
  );
}

/** The portfolio agent's answer to a ready-made question, worked out from the data (no AI yet; docs/hardcoded.md). */
function AgentAnswer({ vm, q, onClose }: { vm: BriefVM; q: AgentQuestion | null; onClose: () => void }) {
  const t = useT();
  const { open } = useItem();
  if (!q) return null;
  const a = briefAnswers(vm.initiatives, vm.pillars, vm.decisions.length);
  const rows: { key: string; name: string; meta: string }[] = q === "miss"
    ? willMiss(vm.initiatives, vm.today).map((i) => ({ key: `initiative:${i.id}`, name: i.name, meta: t("brief.ans.miss", { s: t(`iniStatus.${i.status}`), p: i.progress, d: i.due ?? "—" }) }))
    : q === "release" ? a.under.map((i) => ({ key: `initiative:${i.id}`, name: i.name, meta: t("brief.ans.release", { v: eur(i.money.shortfall), p: pct(i.money.variance) }) }))
    : vm.pillars.map((p) => ({ key: `pillar:${p.id}`, name: p.name, meta: t("brief.ans.got", { a: eur(p.money.actual), k: p.krProgress }) }));
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("brief.ask")} actions={<Button onClick={onClose}>{t("common.close")}</Button>}>
      <div data-testid="brief-agent" className="flex flex-col gap-3">
        <p className="m-0 rounded-btn bg-sel px-3 py-2 text-[15px] font-semibold text-navy">{t(`brief.question.${q}`)}</p>
        <p className="m-0 text-[14.5px] text-t2">{t(rows.length ? `brief.ans.${q}Intro` : "brief.ans.none", { n: rows.length })}</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {rows.map((r) => (
            <li key={r.key} className="border-t border-bd-2 first:border-0">
              <button type="button" onClick={() => { onClose(); open(r.key); }} className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-[var(--bg)]">
                <b className="text-[14.5px]">{r.name}</b><span className="text-[13.5px] text-t2">{r.meta}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="m-0 text-[12.5px] text-mut">{t("brief.ans.note")}</p>
      </div>
    </Modal>
  );
}

/** "Ask the portfolio agent" in the page header. */
export function AskAgentButton() {
  const t = useT();
  return <Button variant="primary" onClick={() => ask("miss")}><Icon name="sparkles" size={16} />{t("brief.ask")}</Button>;
}
