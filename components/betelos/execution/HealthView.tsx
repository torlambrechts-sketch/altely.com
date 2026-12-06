"use client";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { Select } from "../Field";
import { DataTable } from "../DataTable";
import { StatusPill } from "../StatusPill";
import { ProgressBar } from "../ProgressBar";
import { TypeChip } from "../TypeChip";
import { PersonAvatar } from "../PersonAvatar";
import { StrategyChip } from "../StrategyChip";
import { Button } from "../Button";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { decide } from "@/lib/db/strategyActions";
import type { Status, InitiativeStatus } from "@/lib/domain/enums";

export type HealthVM = {
  objectives: { id: string; name: string; unit: string; progress: number; status: Status }[];
  kpis: { id: string; name: string; unitLabel: string; baseline: number; value: number; target: number; status: Status; objective: string; frequency: string }[];
  warnings: { id: string; type: "key_result" | "initiative"; name: string; parent: string; status: Status; statusLabelKey: string }[];
  initiatives: { id: string; name: string; status: InitiativeStatus; tone: Status; progress: number; objective: string }[];
  focus: { id: string; title: string; kind: "key_result" | "initiative" | "kpi" | "objective"; status: Status; detail: { key: string; vars: Record<string, string | number> } }[];
  checkIns: { id: string; at: number; authorId: string | null; status: Status; targetType: string; target: string; note: string; next: string; confidence: number | null }[];
  quality: { id: string; name: string; objective: string; ownerId: string | null; issues: string[] }[];
  decisions: { id: string; title: string; status: "proposed" | "approved" | "rejected"; proposedBy: string | null; ownerId: string | null; decidedAt: string | null; link: string; votes: Record<string, string> }[];
  people: Record<string, { name: string; initials: string; color: string }>;
  canDecide: boolean;
};
const VIEWS = ["overview", "initiatives", "kpis", "warnings", "focus", "checkins", "quality", "decisions"] as const;

/** Health: Overview, Initiatives, KPIs, Early warnings, Focus, Check-ins, Key result quality, Decisions (a dropdown: more than 3 views). */
export function HealthView({ d }: { d: HealthVM }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [view, setView] = useState("overview");
  const who = (id: string | null) => { const p = id ? d.people[id] : null; return p ? <span className="flex items-center gap-2"><PersonAvatar initials={p.initials} color={p.color} size={22} />{p.name}</span> : "—"; };
  const date = (x: number) => new Date(x).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const num = (n: number, u: string) => `${n}${u === "%" ? " %" : u ? ` ${u}` : ""}`;
  return (
    <ContentBox boxKey="health" title={t("health.box")} sub={t(`health.view.${view}`)}
      actions={<Select aria-label={t("health.views")} className="w-[180px]" options={VIEWS.map((v) => ({ value: v, label: t(`health.view.${v}`) }))} value={view} onChange={setView} />}>
      {view === "overview" && <DataTable label={t("health.view.overview")} rows={d.objectives} rowKey={(o) => o.id} columns={[
        { key: "n", header: t("plan.col.objective"), sort: (o) => o.name, cell: (o) => <span className="font-semibold">{o.name}{o.unit && <span className="font-normal text-mut"> · {o.unit}</span>}</span> },
        { key: "s", header: t("plan.col.status"), sort: (o) => o.status, cell: (o) => <StatusPill status={o.status} dot label={t(`status.${o.status}`)} /> },
        { key: "p", header: t("plan.col.progress"), sort: (o) => o.progress, cell: (o) => <span className="flex items-center gap-2"><ProgressBar value={o.progress} status={o.status} width={110} /><b className="text-navy">{o.progress} %</b></span> },
      ]} />}
      {view === "initiatives" && <DataTable label={t("health.view.initiatives")} rows={d.initiatives} rowKey={(i) => i.id} columns={[
        { key: "n", header: t("plan.type.initiative"), sort: (i) => i.name, cell: (i) => <span className="flex flex-col"><b className="font-semibold">{i.name}</b><span className="text-[13px] text-mut">{i.objective}</span></span> },
        { key: "s", header: t("plan.col.status"), cell: (i) => <StatusPill status={i.tone} dot label={t(`iniStatus.${i.status}`)} /> },
        { key: "p", header: t("plan.col.progress"), sort: (i) => i.progress, cell: (i) => <span className="flex items-center gap-2"><ProgressBar value={i.progress} status={i.tone} width={110} /><b className="text-navy">{i.progress} %</b></span> },
      ]} />}
      {view === "kpis" && <DataTable label={t("health.view.kpis")} rows={d.kpis} rowKey={(k) => k.id} columns={[
        { key: "n", header: t("health.kpi"), sort: (k) => k.name, cell: (k) => <span className="flex flex-col"><b className="font-semibold">{k.name}</b><span className="text-[13px] text-mut">{k.objective || k.frequency}</span></span> },
        { key: "b", header: t("plan.f.baseline"), align: "right", cell: (k) => num(k.baseline, k.unitLabel) },
        { key: "v", header: t("ck.value"), align: "right", sort: (k) => k.value, cell: (k) => <b>{num(k.value, k.unitLabel)}</b> },
        { key: "t", header: t("plan.f.target"), align: "right", cell: (k) => num(k.target, k.unitLabel) },
        { key: "s", header: t("plan.col.status"), cell: (k) => <StatusPill status={k.status} dot label={t(`kpiStatus.${k.status}`)} /> },
      ]} />}
      {view === "warnings" && <DataTable label={t("health.view.warnings")} rows={d.warnings} rowKey={(w) => w.id} columns={[
        { key: "n", header: t("plan.col.item"), cell: (w) => <span className="flex items-center gap-2"><TypeChip type={w.type} label={t(`plan.type.${w.type}`)} /><b className="font-semibold">{w.name}</b><span className="text-mut">· {w.parent}</span></span> },
        { key: "s", header: t("plan.col.status"), cell: (w) => <StatusPill status={w.status} dot label={t(w.statusLabelKey)} /> },
      ]} />}
      {view === "focus" && <DataTable label={t("health.view.focus")} rows={d.focus} rowKey={(f) => `${f.kind}-${f.id}`} columns={[
        { key: "n", header: t("plan.col.item"), cell: (f) => <span className="flex items-center gap-2"><TypeChip type={f.kind === "kpi" ? "ambition" : f.kind} label={t(f.kind === "kpi" ? "health.kpi" : `plan.type.${f.kind}`)} /><b className="font-semibold">{f.title}</b></span> },
        { key: "w", header: t("health.why"), cell: (f) => <span className="text-t2">{t(f.detail.key, { ...f.detail.vars, status: f.detail.vars.statusKey ? t(String(f.detail.vars.statusKey)) : "" })}</span> },
        { key: "s", header: t("plan.col.status"), cell: (f) => <StatusPill status={f.status} dot label={t(`status.${f.status}`)} /> },
      ]} />}
      {view === "checkins" && <DataTable label={t("health.view.checkins")} rows={d.checkIns} rowKey={(c) => c.id} columns={[
        { key: "d", header: t("fnd.history.when"), sort: (c) => -c.at, cell: (c) => <span className="whitespace-nowrap text-t2">{date(c.at)}</span> },
        { key: "a", header: t("fnd.history.who"), cell: (c) => who(c.authorId) },
        { key: "t", header: t("plan.col.item"), cell: (c) => <span className="flex flex-col"><b className="font-semibold">{c.target}</b>{c.note && <span className="text-[13px] text-t2">{c.note}</span>}{c.next && <span className="text-[13px] text-mut">{t("health.next")}: {c.next}</span>}</span> },
        { key: "c", header: t("health.confidence"), align: "right", cell: (c) => (c.confidence ? `${c.confidence} / 3` : "—") },
        { key: "s", header: t("plan.col.status"), cell: (c) => <StatusPill status={c.status} dot label={t(`status.${c.status}`)} /> },
      ]} />}
      {view === "quality" && <DataTable label={t("health.view.quality")} rows={d.quality.filter((q) => q.issues.length)} rowKey={(q) => q.id} columns={[
        { key: "n", header: t("plan.type.key_result"), sort: (q) => q.name, cell: (q) => <span className="flex flex-col"><b className="font-semibold">{q.name}</b><span className="text-[13px] text-mut">{q.objective}</span></span> },
        { key: "o", header: t("plan.col.owner"), cell: (q) => who(q.ownerId) },
        { key: "i", header: t("health.issues"), sort: (q) => q.issues.length, cell: (q) => <span className="flex flex-wrap gap-1.5">{q.issues.map((i) => <StrategyChip key={i} kind="not_linked" label={t(`krIssue.${i}`)} />)}</span> },
      ]} />}
      {view === "decisions" && <DataTable label={t("health.view.decisions")} rows={d.decisions} rowKey={(x) => x.id} columns={[
        { key: "n", header: t("health.decision"), cell: (x) => <span className="flex flex-col"><b className="font-semibold">{x.title}</b>{x.link && <span className="text-[13px] text-mut">{x.link}</span>}</span> },
        { key: "p", header: t("health.proposedBy"), cell: (x) => who(x.proposedBy) },
        { key: "v", header: t("health.votes"), cell: (x) => { const v = Object.values(x.votes); return <span className="text-t2">{t("health.voteCount", { f: v.filter((y) => y === "for").length, a: v.filter((y) => y === "against").length, s: v.filter((y) => y === "abstain").length })}</span>; } },
        { key: "s", header: t("plan.col.status"), cell: (x) => <StrategyChip kind={x.status === "approved" ? "approved" : x.status === "rejected" ? "looser" : "sent"} label={t(`decision.${x.status}`)} /> },
        { key: "a", header: "", cell: (x) => d.canDecide && x.status === "proposed" ? <span className="flex gap-1"><Button variant="ghost" onClick={() => run(() => decide(slug, x.id, "rejected"))}>{t("health.reject")}</Button><Button aria-label={`${t("health.approve")} ${x.title}`} onClick={() => run(() => decide(slug, x.id, "approved"))}>{t("health.approve")}</Button></span> : x.decidedAt ?? "" },
      ]} />}
    </ContentBox>
  );
}
