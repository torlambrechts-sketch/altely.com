"use client";
import { setPref } from "@/lib/db/actions";
import { useState } from "react";
import Link from "next/link";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { UnitPicker } from "../UnitPicker";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { DataTable, type Column } from "../DataTable";
import { Button } from "../Button";
import { ConfirmDelete } from "../Modal";
import { ProgressBar } from "../ProgressBar";
import { PersonAvatar } from "../PersonAvatar";
import { useItemProps } from "../drawer/useItem";
import { startNextPeriod, startClosing, addAnnualCycle } from "@/lib/db/periodActions";
import type { ObjectiveRow } from "../home/types";
import { ScoreChip } from "./Close";
import { Icon } from "../Icon";
import { FilterBar } from "../FilterBar";
import { RequestAccessButton } from "../home/Access";

export type PeriodPick = { value: string; options: { value: string; label: string }[]; open: boolean; label: string; /** F1 countdown chip: "Planning closes in 4 days", "12 days left". */ countdown?: string | null } | null;

/** Page-header period dropdown (?period=). Hidden when the org has only one period; pass `countdown` to the page header for the kicker. */
export function PeriodPicker({ period }: { period: PeriodPick }) {
  const t = useT();
  if (!period) return null;
  // The countdown ("24 days left") is in the page kicker (spec v16: no chips in the header).
  if (period.options.length < 2) return null;
  return <><UnitPicker label={t("period.pick")} options={period.options} value={period.value} param="period" /></>;
}

/** A line above the content when the page shows a closed period. */
export function ClosedNote({ period }: { period: PeriodPick }) {
  const t = useT();
  if (!period || period.open) return null;
  return <p role="status" className="m-0 rounded-box border border-line bg-soft px-4 py-3 text-sm text-fg-2" data-closed-note>{t("period.closedNote", { label: period.label })}</p>;
}

/** AC15: the link was to an OKR the person may not see. Nothing about it is shown, only that access is denied. */
export function NoAccessNote({ denied, objectiveId }: { denied: boolean; /** F13: with an objective link, the person can ask its owner for access. */ objectiveId?: string | null }) {
  const t = useT();
  if (!denied) return null;
  return <div role="alert" className="flex items-center gap-3 rounded-box border border-line bg-danger-bg px-4 py-3 text-sm text-danger-fg" data-no-access>
    <span className="flex-1">{t("access.denied")}</span>{objectiveId && <RequestAccessButton objectiveId={objectiveId} />}
  </div>;
}

export type HistoryPeriod = {
  id: string; label: string; dates: string; objectives: number; krCount: number; progress: number; score: number | null;
  health: { on: number; risk: number; off: number; none: number; total: number }; company: ObjectiveRow[];
};

function HistoryObjective({ o }: { o: ObjectiveRow }) {
  const t = useT();
  const props = useItemProps()(`obj:${o.id}`);
  const p = o.progress ?? 0;
  return (
    <li>
      <div {...props} role="button" className="flex items-center gap-4 rounded-control px-2 py-2 outline-none hover:bg-page focus-visible:ring-2 focus-visible:ring-accent">
        <span className="min-w-0 flex-1 text-sm font-semibold text-fg">{o.title}</span>
        {o.owner && <PersonAvatar initials={o.owner.initials} color={o.owner.color} size={24} />}
        <span className="w-24 shrink-0 text-xs text-fg-muted">{o.supportedBy ? t("history.supported", { n: o.supportedBy }) : ""}</span>
        <span className="w-24 shrink-0 text-xs font-semibold text-fg-2">{o.decision ? t(`grade.decision.${o.decision}`) : t("grade.notGraded")}</span>
        <ProgressBar value={p} status={p >= 100 ? "completed" : p >= 70 ? "on_track" : p >= 40 ? "at_risk" : "off_track"} width={120} label={t("history.progress", { n: p })} />
        <span className="w-12 shrink-0 text-right"><ScoreChip score={o.score} /></span>
      </div>
    </li>
  );
}

/** Strategy › History: one box per closed period with how it ended and its company objectives (rows open the objective). */
export function PeriodHistory({ periods }: { periods: HistoryPeriod[] }) {
  const t = useT();
  const [q, setQ] = useState("");
  if (!periods.length) return <ContentBox boxKey="strategy.history" title={t("period.title")}><EmptyState title={t("history.empty")} sub={t("history.emptySub")} /></ContentBox>;
  // AC40: one content box, one collapsible section per period; the page toolbar has the one search (spec v16).
  const hit = (p: HistoryPeriod) => !q || [p.label, ...p.company.map((o) => o.title)].some((x) => x.toLowerCase().includes(q.toLowerCase()));
  const shown = periods.filter(hit);
  return <>
    <div data-page-toolbar><FilterBar filterSetId="strategy.history" placeholder={t("history.search")} q={q} onQ={setQ} count={t("common.showing", { n: shown.length })} /></div>
    <ContentBox boxKey="strategy.history" title={t("history.box")} sub={String(shown.length)}>
      {shown.length ? <div className="flex flex-col divide-y divide-line-subtle">{shown.map((p) => <HistorySection key={p.id} p={p} />)}</div> : <EmptyState title={t("common.noMatches")} />}
    </ContentBox>
  </>;
}

function HistorySection({ p }: { p: HistoryPeriod }) {
  const t = useT();
  const { slug, prefs } = useApp();
  // PLAT-AC-45: open by default; a closed section stays closed for this person.
  const [open, setOpenState] = useState(prefs[`open:history:${p.id}`] !== "closed");
  const setOpen = (v: boolean) => { setOpenState(v); void setPref(slug, `open:history:${p.id}`, v ? "open" : "closed"); };
  return (
    <section className="flex flex-col gap-3 py-3" data-history-section={p.label}>
      <header className="flex items-center gap-3">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex flex-1 items-baseline gap-3 rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <Icon name={open ? "chevron-down" : "chevron-right"} size={16} />
          <h3 className="m-0 text-base font-bold text-fg">{p.label}</h3>
          <span className="text-sm text-fg-muted">{p.dates}</span>
        </button>
        <Link href={`/${slug}/execution?period=${p.id}&scope=all`} className="rounded-control text-sm font-semibold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent">{t("history.openOutline")}</Link>
      </header>
      {open && <div className="flex flex-col gap-4 pl-6" data-history-period={p.label}>
        <div className="flex flex-wrap items-center gap-6 text-sm text-fg-2">
          <span className="text-xl font-bold text-fg">{t("history.progress", { n: p.progress })}</span>
          {p.score !== null && <span className="flex items-center gap-2" data-period-score>{t("grade.score")} <ScoreChip score={p.score} /></span>}
          <span>{t("history.health", { on: p.health.on, risk: p.health.risk, off: p.health.off })}</span>
          <span className="text-fg-muted">{t("history.counts", { objectives: p.objectives, krs: p.krCount })}</span>
        </div>
        <section className="flex flex-col gap-1">
          <h4 className="kicker m-0">{t("history.company")}</h4>
          <ul className="m-0 flex list-none flex-col p-0">{p.company.map((o) => <HistoryObjective key={o.id} o={o} />)}</ul>
        </section>
      </div>}
    </section>
  );
}

export type PeriodLine = { id: string; label: string; dates: string; state: "closed" | "closing" | "current" | "next"; objectives: number };

/** "Start next period" (admins): asks first, then closes the current period. The toast has Undo. */
export function StartNextPeriodButton({ current, next, ungraded = 0, notDone = [] }: { current: string; next: string; ungraded?: number; /** AC13 (v18): teams not done grading. */ notDone?: { name: string; n: number }[] }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  return <>
    {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
    <Button variant="primary" onClick={() => { setError(""); setOpen(true); }}>{t("period.start")}</Button>
    <ConfirmDelete open={open} onOpenChange={setOpen} title={t("period.startTitle", { label: next })} body={[t("period.startBody", { current, label: next }), ungraded ? t("period.ungraded", { n: ungraded, current, label: next, teams: notDone.map((x) => `${x.name} (${x.n})`).join(", ") }) : ""].filter(Boolean).join(" ")}
      confirmLabel={t(ungraded ? "period.startAnyway" : "period.startConfirm", { label: next })} onConfirm={async () => { const r = await run(() => startNextPeriod(slug, { confirmUngraded: true })); setError(r.ok ? "" : r.message); }} />
  </>;
}

/** Cycle actions next to "Start next period" (F1): move the current quarter to Closing, add an annual cycle. */
export function CycleButtons({ closing, annual }: { closing: string | null; annual: string | null }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  return <>
    {annual && <Button onClick={() => run(() => addAnnualCycle(slug))}>{t("period.addAnnual", { label: annual })}</Button>}
    {closing && <Button onClick={() => run(() => startClosing(slug))}>{t("period.startClosing", { label: closing })}</Button>}
  </>;
}

/** Settings › Organization › Periods: every period with its dates, state and objective count. */
export function PeriodsList({ periods }: { periods: PeriodLine[] }) {
  const t = useT();
  const tone = { closed: "ns", closing: "risk", current: "on", next: "done" } as const;
  const columns: Column<PeriodLine>[] = [
    { key: "label", header: t("period.col.label"), cell: (r) => <b className="text-fg">{r.label}</b> },
    { key: "dates", header: t("period.col.dates"), cell: (r) => r.dates },
    { key: "state", header: t("period.col.state"), cell: (r) => <span className="rounded-full px-2 text-xs font-bold" style={{ background: `var(--st-${tone[r.state]}-bg)`, color: `var(--st-${tone[r.state]}-tx)` }}>{t(`period.state.${r.state}`)}</span> },
    { key: "objectives", header: t("period.col.objectives"), cell: (r) => r.objectives, align: "right" },
  ];
  return (
    <ContentBox boxKey="org-periods" title={t("period.title")} sub={String(periods.length)}>
      {periods.length ? <DataTable label={t("period.title")} columns={columns} rows={periods} rowKey={(r) => r.id} /> : <EmptyState title={t("history.empty")} />}
    </ContentBox>
  );
}
