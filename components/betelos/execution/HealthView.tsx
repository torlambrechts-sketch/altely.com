"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { StrategyChip } from "../StrategyChip";
import { PersonAvatar } from "../PersonAvatar";
import { Button } from "../Button";
import { Modal } from "../Modal";
import { Field, Select, TextInput } from "../Field";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { OverviewRow, OverviewMore, OverviewPanel, LegendItem } from "../overview/OverviewBox";
import { BarList, KeyTiles, MiniList, WeekBars } from "../overview/Charts";
import { decide } from "@/lib/db/strategyActions";
import { raiseWarning, setKrKind, answerPulse, saveRetro } from "@/lib/db/healthActions";
import { band, SCORE_KEYS, KR_CHECKS, type ScoreKey } from "@/lib/domain/health";
import type { HealthVM2 as VM } from "@/lib/db/healthView";
import { cn } from "../cn";

const SECTIONS = ["overview", "kpis", "warnings", "focus", "checkins", "kr", "decisions", "pulse", "retro"] as const;
const SCORE_SECTION: Record<ScoreKey, string> = { focus: "focus", check: "checkins", kr: "kr", dec: "decisions", warn: "warnings", recall: "pulse", retro: "retro" };
const BAND = { on_track: "var(--ov-good)", at_risk: "var(--ov-warn)", off_track: "var(--ov-off)", not_started: "var(--ov-track)" } as const;

/** Section in the URL (?s=) so the overview's score rows can open it (prototype hv). */
function useSection() {
  const router = useRouter(); const path = usePathname(); const params = useSearchParams();
  const s = (SECTIONS as readonly string[]).includes(params.get("s") ?? "") ? params.get("s")! : "overview";
  return [s, (v: string) => { const q = new URLSearchParams(params); q.set("s", v); router.replace(`${path}?${q}`, { scroll: false }); }] as const;
}
type T = (k: string, v?: Record<string, string | number>) => string;
const warnTitle = (t: T, w: { kind: string; vars: Record<string, string | number> }) => t(`hl.w.${w.kind}`, w.vars);
const warnWhy = (t: T, w: { kind: string; vars: Record<string, string | number> }) => t(`hl.why.${w.kind}`, w.vars);

/** Health overview (prototype hOverview): the seven scores, early warnings by kind, check-ins per week; double size adds key numbers and the warnings to act on. */
export function HealthOverview({ vm }: { vm: VM }) {
  const t = useT();
  const [, setS] = useSection();
  const { open } = useItem();
  const red = vm.warnings.filter((w) => w.sev === "red").length, amber = vm.warnings.length - red;
  const mx = Math.max(1, ...vm.warnKinds.map((k) => k.n));
  return (
    <>
      <OverviewRow>{[
        <OverviewPanel key="s" title={t("hl.scores")} aside={<><LegendItem color="var(--ov-good)" label={t("hl.band.on")} /><LegendItem color="var(--ov-warn)" label={t("hl.band.mid")} /><LegendItem color="var(--ov-off)" label={t("hl.band.low")} /></>}>
          <BarList rows={SCORE_KEYS.map((k) => ({ id: k, name: t(`hl.score.${k}`), value: vm.scores[k] ?? 0, text: vm.scores[k] === null ? "—" : String(vm.scores[k]), color: BAND[band(vm.scores[k])] }))}
            onPick={(id) => setS(SCORE_SECTION[id as ScoreKey])} pickLabel={(n, v) => t("hl.openScore", { name: n, n: v })} />
        </OverviewPanel>,
        <OverviewPanel key="w" title={t("hl.warnings")} aside={<><LegendItem color="var(--ov-off)" label={t("hl.redN", { n: red })} /><LegendItem color="var(--ov-warn)" label={t("hl.amberN", { n: amber })} /></>}>
          <BarList rows={vm.warnKinds.map((k) => ({ id: k.kind, name: t(`hl.w.${k.kind}`, k.sample), value: Math.round((k.n / mx) * 100), text: String(k.n), color: k.red ? "var(--ov-off)" : "var(--ov-warn)" }))} onPick={() => setS("warnings")} />
        </OverviewPanel>,
        <OverviewPanel key="c" title={t("ov.checkIns")} aside={<><LegendItem color="var(--ov-on)" label={t("status.on_track")} /><LegendItem color="var(--ov-risk)" label={t("status.at_risk")} /><LegendItem color="var(--ov-off)" label={t("status.off_track")} /></>}>
          <WeekBars weeks={vm.weekly} label={t("ov.checkIns")} title={(w) => t("ov.weekTip", { n: w.index, on: w.on, risk: w.risk, off: w.off })} />
        </OverviewPanel>,
      ]}</OverviewRow>
      <OverviewMore>{[
        <OverviewPanel key="n" title={t("ov.keyNumbers")}><KeyTiles tiles={[
          { label: t("plan.ov.delivered"), value: `${vm.plan.progress} %` }, { label: t("hl.n.red"), value: String(red), tone: red ? "warn" : undefined }, { label: t("hl.n.krPass"), value: `${vm.kr.ok}/${vm.kr.n}` },
          { label: t("hl.n.waiting"), value: String(vm.dec.rows.filter((x) => x.status === "proposed").length) }, { label: t("hl.n.noRetro"), value: String(vm.retro.rows.filter((r) => !r.done).length) }, { label: t("hl.n.pulse"), value: vm.pulse ? String(vm.pulse.n) : "—" },
        ]} /></OverviewPanel>,
        <OverviewPanel key="r" title={t("hl.redFirst")}><MiniList onOpen={(k) => open(k)} items={vm.warnings.filter((w) => w.item).slice(0, 5).map((w) => ({ key: w.item!, name: warnTitle(t, w), meta: warnWhy(t, w), color: w.sev === "red" ? "var(--ov-off)" : "var(--ov-warn)" }))} /></OverviewPanel>,
        <OverviewPanel key="m" title={t("hl.missing")}><MiniList onOpen={() => setS("checkins")} items={vm.check.teams.filter((x) => x.missing.length).slice(0, 5).map((x) => ({ key: x.id, name: x.name, meta: x.missing.join(", "), color: "var(--ov-risk)" }))} /></OverviewPanel>,
        <OverviewPanel key="p" title={t("hl.score.recall")}>{vm.pulse ? <KeyTiles tiles={[{ label: t("hl.p.all"), value: `${vm.pulse.all ?? 0} %` }, { label: t("hl.p.lead"), value: `${vm.pulse.lead ?? 0} %` }, { label: t("hl.p.others"), value: `${vm.pulse.others ?? 0} %` }]} /> : <span className="text-[13.5px] text-on-navy-2">{t("hl.noPulse")}</span>}</OverviewPanel>,
      ]}</OverviewMore>
    </>
  );
}

/** Health (prototype vHealth): one content box with a Section dropdown: Overview, KPIs, Early warnings, Focus, Check-ins, Key result quality, Decisions, Strategy pulse, Retrospectives. */
export function HealthView({ vm, canDecide, canEdit }: { vm: VM; canDecide: boolean; canEdit: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const { open } = useItem();
  const [s, setS] = useSection();
  const [retro, setRetro] = useState<{ id: string; name: string } | null>(null);
  const who = (id: string | null) => { const p = id ? vm.people[id] : null; return p ? <span className="flex items-center gap-2 whitespace-nowrap"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  const num = (n: number, u: string) => `${n.toLocaleString("en-GB")}${u === "%" ? " %" : u ? ` ${u}` : ""}`;
  const label = (x: string) => x === "kpis" ? t("hl.sec.kpis", { n: vm.kpis.length }) : x === "warnings" ? t("hl.sec.warnings", { n: vm.warnings.length }) : t(`hl.sec.${x}`);
  const Section = ({ title, aside, action, children }: { title: string; aside?: string; action?: React.ReactNode; children: React.ReactNode }) => (
    <section className="flex flex-col gap-2"><div className="flex items-center gap-4 py-1"><h3 className="m-0 text-[20px] font-semibold text-ink">{title}</h3>{aside && <span className="flex-1 text-[14px] text-t2">{aside}</span>}{!aside && <span className="flex-1" />}{action}</div>{children}</section>
  );
  const warnList = (W: VM["warnings"]) => W.length ? (
    <ul className="m-0 list-none p-0" data-testid="health-warnings">
      {W.map((w) => (
        <li key={w.key} className="grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 border-b border-bd-2 py-3">
          <span className={cn("rounded-md px-2.5 py-1 text-[13px] font-semibold", w.sev === "red" ? "bg-[var(--st-off-bg)] text-[var(--st-off-tx)]" : "bg-[var(--st-risk-bg)] text-[var(--st-risk-tx)]")}>{t(`hl.sev.${w.sev}`)}</span>
          <span className="flex min-w-0 flex-col"><b className="text-[15px] font-semibold">{warnTitle(t, w)}</b><span className="text-[13.5px] text-t2">{warnWhy(t, w)}</span></span>
          {w.item ? <Button onClick={() => open(w.item!)}>{t("hl.open")}</Button> : <span />}
          {w.raised ? <span className="text-[13px] text-t2">{t("hl.onIssues")}</span> : <Button onClick={() => run(() => raiseWarning(slug, w.key, warnTitle(t, w)))} aria-label={`${t("hl.raise")} ${warnTitle(t, w)}`}>{t("hl.raise")}</Button>}
        </li>
      ))}
    </ul>) : <p className="m-0 text-t2">{t("hl.noWarnings")}</p>;

  return (
    <ContentBox boxKey="health" title={t("health.box")} sub={label(s)}
      actions={<label className="flex items-center gap-2 text-[12.5px] font-extrabold uppercase tracking-[.08em] text-t2">{t("hl.section")}
        <Select aria-label={t("hl.section")} className="w-auto min-w-[220px] normal-case tracking-normal" options={SECTIONS.map((x) => ({ value: x, label: label(x) }))} value={s} onChange={setS} /></label>}>
      <div className="flex flex-col gap-4 p-3.5">
        {s === "overview" && <>
          <Section title={t("hl.topWarnings")} aside={t("hl.topWarningsSub")} action={<Button onClick={() => setS("warnings")}>{t("hl.allWarnings")}</Button>}>{warnList(vm.warnings.slice(0, 5))}</Section>
          <p className="m-0 text-[14px] text-t2">{t("hl.note")}</p>
        </>}
        {s === "warnings" && <Section title={t("hl.warnings")} aside={t("hl.warnCount", { n: vm.warnings.length })}>{warnList(vm.warnings)}</Section>}
        {s === "kpis" && <DataTable label={label("kpis")} rows={vm.kpis} rowKey={(k) => k.id} itemKey={(k) => `kpi:${k.id}`} columns={[
          { key: "n", header: t("health.kpi"), sort: (k) => k.name, cell: (k) => <span className="flex flex-col"><b className="font-semibold">{k.name}</b><span className="text-[13px] text-mut">{k.objective || k.frequency}</span></span> },
          { key: "v", header: t("ck.value"), align: "right", sort: (k) => k.value, cell: (k) => <b>{num(k.value, k.unitLabel)}</b> },
          { key: "t", header: t("plan.f.target"), align: "right", cell: (k) => num(k.target, k.unitLabel) },
          { key: "s", header: t("plan.col.status"), cell: (k) => <StatusPill status={k.status} dot label={t(`kpiStatus.${k.status}`)} /> },
        ]} />}
        {s === "focus" && <Section title={t("hl.limits")} aside={t("hl.limitsSub", { co: vm.limits.co, team: vm.limits.team, n: vm.focus.pillars, o: vm.focus.orphP })}>
          <DataTable label={t("hl.limits")} rows={vm.focus.teams} rowKey={(x) => x.id} columns={[
            { key: "u", header: t("ud.col.unit"), cell: (x) => <b className="font-semibold">{x.name}</b> },
            { key: "n", header: t("fnd.col.objectives"), align: "right", sort: (x) => x.n, cell: (x) => x.n },
            { key: "s", header: t("plan.col.status"), cell: (x) => <StatusPill status={x.n > vm.limits.team ? "at_risk" : "on_track"} dot label={t(x.n > vm.limits.team ? "hl.overLimit" : "hl.withinLimit")} /> },
          ]} /></Section>}
        {s === "checkins" && <Section title={t("hl.ckByTeam")} aside={t("hl.ckSub", { d: vm.check.d, n: vm.check.n })}>
          <DataTable label={t("hl.ckByTeam")} rows={vm.check.teams} rowKey={(x) => x.id} columns={[
            { key: "u", header: t("ud.col.unit"), cell: (x) => <b className="font-semibold">{x.name || "—"}</b> },
            { key: "d", header: t("hl.checkedIn"), align: "right", sort: (x) => x.d / x.n, cell: (x) => `${x.d} / ${x.n}` },
            { key: "m", header: t("hl.notYet"), cell: (x) => <span className="text-t2">{x.missing.join(", ") || "—"}</span> },
          ]} /></Section>}
        {s === "kr" && <Section title={t("hl.score.kr")} aside={t("hl.krSub", { ok: vm.kr.ok, n: vm.kr.n })}>
          <DataTable label={t("hl.score.kr")} rows={vm.kr.rows} rowKey={(k) => k.id} itemKey={(k) => `key_result:${k.id}`} columns={[
            { key: "n", header: t("plan.type.key_result"), sort: (k) => k.name, cell: (k) => <span className="flex flex-col"><b className="font-semibold">{k.name}</b><span className="text-[13px] text-mut">{k.objective}</span></span> },
            ...KR_CHECKS.filter((c) => c !== "leadLag").map((c) => ({ key: c, header: t(`hl.chk.${c}`), align: "center" as const, cell: (k: VM["kr"]["rows"][number]) => <span aria-label={t(k.checks[c] ? "hl.yes" : "hl.no")} className={k.checks[c] ? "text-[var(--st-on-tx)]" : "text-[var(--st-off-tx)]"}>{k.checks[c] ? "✓" : "✗"}</span> })),
            { key: "lt", header: t("hl.chk.leadLag"), cell: (k) => canEdit ? <span className="flex gap-1.5">
              <Select aria-label={t("hl.kindFor", { name: k.name })} options={[{ value: "", label: "—" }, { value: "lead", label: t("hl.lead") }, { value: "lag", label: t("hl.lag") }]} value={k.kind ?? ""} onChange={(v) => run(() => setKrKind(slug, k.id, (v || null) as "lead" | "lag" | null, k.leadId))} />
              {k.kind === "lag" && <Select aria-label={t("hl.leadFor", { name: k.name })} options={[{ value: "", label: t("hl.noLead") }, ...vm.kr.leadOptions.filter((o) => o.value !== k.id)]} value={k.leadId ?? ""} onChange={(v) => run(() => setKrKind(slug, k.id, "lag", v || null))} />}
            </span> : <span>{k.kind ? t(`hl.${k.kind}`) : "—"}</span> },
          ]} /></Section>}
        {s === "decisions" && <Section title={t("hl.score.dec")} aside={t("hl.decSub", { own: vm.dec.ownP ?? 0, due: vm.dec.dueP ?? 0, c: vm.dec.cycle ?? "—", s: vm.dec.stale })}>
          <DataTable label={t("hl.score.dec")} rows={vm.dec.rows} rowKey={(x) => x.id} columns={[
            { key: "n", header: t("health.decision"), cell: (x) => <span className="flex flex-col"><b className="font-semibold">{x.title}</b>{x.link && <span className="text-[13px] text-mut">{x.link}</span>}</span> },
            { key: "o", header: t("hl.decider"), cell: (x) => who(x.ownerId) },
            { key: "d", header: t("hl.decideBy"), cell: (x) => x.due ?? <span className="text-[var(--st-risk-tx)]">{t("hl.noDate")}</span> },
            { key: "s", header: t("plan.col.status"), cell: (x) => <StrategyChip kind={x.status === "approved" ? "approved" : x.status === "rejected" ? "looser" : "sent"} label={t(`decision.${x.status}`)} /> },
            { key: "a", header: "", cell: (x) => canDecide && x.status === "proposed" ? <span className="flex gap-1"><Button variant="ghost" onClick={() => run(() => decide(slug, x.id, "rejected"))}>{t("health.reject")}</Button><Button aria-label={`${t("health.approve")} ${x.title}`} onClick={() => run(() => decide(slug, x.id, "approved"))}>{t("health.approve")}</Button></span> : x.decidedAt ?? "" },
          ]} /></Section>}
        {s === "pulse" && <PulseSection vm={vm} />}
        {s === "retro" && <Section title={t("hl.sec.retro")} aside={t("hl.retroSub")}>
          <DataTable label={t("hl.sec.retro")} rows={vm.retro.rows} rowKey={(r) => r.id} itemKey={(r) => `initiative:${r.id}`} columns={[
            { key: "n", header: t("hl.finished"), cell: (r) => <b className="font-semibold">{r.name}</b> },
            { key: "o", header: t("plan.col.owner"), cell: (r) => who(r.ownerId) },
            { key: "r", header: t("hl.sec.retro"), cell: (r) => r.done ? <StatusPill status="on_track" label={t("hl.done")} /> : <Button onClick={() => setRetro({ id: r.id, name: r.name })}>{t("hl.runRetro")}</Button> },
          ]} /></Section>}
      </div>
      {retro && <RetroModal target={retro} onClose={() => setRetro(null)} />}
    </ContentBox>
  );
}

function PulseSection({ vm }: { vm: VM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const p = vm.pulse;
  const [recall, setRecall] = useState<string[]>(p?.mine?.recall ?? ["", "", ""]);
  const [ratings, setRatings] = useState<Record<string, number>>({ los1: 3, los2: 3, rel: 3, mgr: 3, ps1: 3, ps2: 3 });
  if (!p) return <p className="m-0 text-t2">{t("hl.noPulse")}</p>;
  return (
    <div className="grid grid-cols-2 gap-6" data-testid="pulse">
      <section className="flex flex-col gap-2">
        <h3 className="m-0 text-[20px] font-semibold">{t("hl.pulseResults", { label: p.label })}</h3>
        <p className="m-0 text-[14px] text-t2">{t("hl.pulseSub", { n: p.n, need: p.need })}</p>
        <DataTable label={t("hl.pulseResults", { label: p.label })} rows={[{ id: "all", k: "hl.p.all", v: p.all }, { id: "lead", k: "hl.p.lead", v: p.lead }, { id: "oth", k: "hl.p.others", v: p.others }, { id: "cons", k: "hl.p.consensus", v: p.consensus }]} rowKey={(r) => r.id} columns={[
          { key: "k", header: "", cell: (r) => t(r.k) }, { key: "v", header: "", align: "right", cell: (r) => <b>{r.v === null ? "—" : `${r.v} %`}</b> },
        ]} />
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="m-0 text-[20px] font-semibold">{t(p.answered ? "hl.pulseUpdate" : "hl.pulseAnswer")}</h3>
        <p className="m-0 text-[14px] text-t2">{t("hl.pulseAsk")}</p>
        {recall.map((r, i) => <Field key={i} label={t("hl.priorityN", { n: i + 1 })}><TextInput value={r} onChange={(e) => setRecall(recall.map((x, j) => (j === i ? e.target.value : x)))} /></Field>)}
        <div className="grid grid-cols-2 gap-3">
          {["los1", "los2", "rel", "mgr"].map((k) => <Field key={k} label={t(`hl.q.${k}`)}><Select options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: t(`hl.scale.${n}`) }))} value={String(ratings[k])} onChange={(v) => setRatings({ ...ratings, [k]: Number(v) })} /></Field>)}
        </div>
        <div><Button variant="primary" onClick={() => run(() => answerPulse(slug, { recall, ratings, rank: null }))}>{t("hl.sendPulse")}</Button></div>
      </section>
    </div>
  );
}

function RetroModal({ target, onClose }: { target: { id: string; name: string }; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [f, setF] = useState({ planned: "", happened: "", why: "", change: "" });
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("hl.retroTitle", { name: target.name })}
      actions={<><Button onClick={onClose}>{t("common.cancel")}</Button><Button variant="primary" onClick={async () => { const r = await run(() => saveRetro(slug, target.id, f)); if (r.ok) onClose(); }}>{t("common.save")}</Button></>}>
      {(["planned", "happened", "why", "change"] as const).map((k) => <Field key={k} label={t(`hl.r.${k}`)}><TextInput value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
    </Modal>
  );
}
