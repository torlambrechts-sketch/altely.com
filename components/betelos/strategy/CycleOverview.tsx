"use client";
import Link from "next/link";
import { useT } from "../Strings";
import { cn } from "../cn";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { SummaryStrip } from "../SummaryStrip";
import { PersonAvatar } from "../PersonAvatar";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { StatusPill } from "../StatusPill";
import type { ScopeRow, TeamReadyRow, ReadinessRow } from "../home/types";

export type CycleOverviewData = {
  stageLabel: string;
  period: { id: string; label: string; startOn: string; endOn: string; closeOn: string; today: string; countdown: string | null } | null;
  next: { label: string; startOn?: string } | null;
  onPace?: number | null; snapshot?: boolean; counts?: { added: number; dropped: number; retargeted: number };
  scope?: ScopeRow[]; teams?: TeamReadyRow[];
};

const pct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n}%`);
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const short = (d: string) => new Date(ms(d)).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Execution › Cycle › Overview (F1, AC53): one view of the running cycle. */
export function CycleOverview({ data, toolbar, change }: { data: CycleOverviewData; toolbar: React.ReactNode; /** ?change= from a summary figure. */ change?: string }) {
  const t = useT();
  const p = data.period;
  if (!p) return <>{toolbar}<ContentBox boxKey="execution.overview" title={t("cycleOverview.title")}><EmptyState title={t("cycleOverview.none")} /></ContentBox></>;
  const c = data.counts ?? { added: 0, dropped: 0, retargeted: 0 };
  const fig = (kind: keyof typeof c, label: string) => (
    <Link href={`?tab=overview&change=${kind}#cycle-scope`} className="rounded-control text-fg underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-selected" data-scope-figure={kind}>{t(label, { n: c[kind] })}</Link>
  );
  return (
    <>
      {toolbar}
      <SummaryStrip label={t("cycleOverview.summary")} items={[
        { value: data.stageLabel, label: t("cycleOverview.stage"), sub: p.label },
        { value: p.countdown ?? "—", label: t("cycleOverview.daysLeft"), sub: t("cycleOverview.ends", { date: short(p.endOn) }) },
        { value: pct(data.onPace), label: t("cycleOverview.onPace"), sub: t("cycleOverview.onPaceSub"), tone: data.onPace == null ? undefined : data.onPace >= 70 ? "ok" : data.onPace >= 40 ? "risk" : "off" },
        { value: <span className="flex flex-wrap gap-x-3 text-lg" data-scope-counts>{fig("added", "cycleOverview.added")}{fig("dropped", "cycleOverview.dropped")}{fig("retargeted", "cycleOverview.retargeted")}</span>, label: t("cycleOverview.scope"), sub: data.snapshot ? t("cycleOverview.scopeSub") : t("cycleOverview.noSnapshot") },
      ]} />
      <CycleTimeline period={p} next={data.next} />
      <ScopeList rows={data.scope ?? []} change={change} />
      <TeamReadiness rows={data.teams ?? []} next={data.next?.label ?? null} />
    </>
  );
}

/** AC53: the period from start to close, with the mid-cycle review, the next period's planning deadline and today. */
function CycleTimeline({ period: p, next }: { period: NonNullable<CycleOverviewData["period"]>; next: CycleOverviewData["next"] }) {
  const t = useT();
  const a = ms(p.startOn), b = ms(p.closeOn), span = Math.max(1, b - a);
  const at = (d: string) => `${Math.min(100, Math.max(0, ((ms(d) - a) / span) * 100))}%`;
  const mid = new Date((a + ms(p.endOn)) / 2).toISOString().slice(0, 10);
  const marks = [
    { key: "start", date: p.startOn, label: t("cycleOverview.t.start") },
    { key: "mid", date: mid, label: t("cycleOverview.t.mid") },
    // The next period usually starts the day this one ends: one mark then.
    ...(next?.startOn && next.startOn !== p.endOn && ms(next.startOn) <= b ? [{ key: "planning", date: next.startOn, label: t("cycleOverview.t.planning", { label: next.label }) }] : []),
    { key: "end", date: p.endOn, label: next?.startOn === p.endOn ? t("cycleOverview.t.endNext", { label: next.label }) : t("cycleOverview.t.end") },
    { key: "close", date: p.closeOn, label: t("cycleOverview.t.close") },
  ];
  // Labels of marks closer than an eighth of the bar drop to a second line, so they never overlap.
  const lane = marks.map((m, i) => i > 0 && ms(m.date) - ms(marks[i - 1]!.date) < span / 8);
  for (let i = 1; i < lane.length; i++) if (lane[i] && lane[i - 1]) lane[i] = false;
  return (
    <ContentBox boxKey="execution.overview.timeline" title={t("cycleOverview.timeline")} sub={t("cycleOverview.timelineSub", { label: p.label })}>
      <div className={cn("px-2 pt-8", lane.some(Boolean) ? "pb-8" : "pb-2")} data-cycle-timeline>
        <div className="relative h-2 rounded-full bg-track" role="img" aria-label={t("cycleOverview.timelineAria", { label: p.label, today: short(p.today) })}>
          <div className="absolute inset-y-0 left-0 rounded-full bg-accent" style={{ width: at(p.today) }} />
          <div className="absolute -top-8 -translate-x-1/2 whitespace-nowrap rounded-control bg-accent px-2 py-1 text-xs font-semibold text-on-accent" style={{ left: at(p.today) }} data-today>{t("cycleOverview.t.today")}</div>
          {marks.map((m) => <span key={m.key} className="absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-full bg-fg-2" style={{ left: at(m.date) }} />)}
        </div>
        <ol className="relative m-0 mt-3 h-12 list-none p-0">
          {marks.map((m, i) => (
            <li key={m.key} className={cn("absolute flex flex-col", i === 0 ? "items-start" : i === marks.length - 1 ? "-translate-x-full items-end" : "-translate-x-1/2 items-center text-center", lane[i] && "translate-y-8")} style={{ left: at(m.date) }} data-mark={m.key}>
              <span className="whitespace-nowrap text-xs font-semibold text-fg-2">{m.label}</span>
              <span className="text-xs text-fg-muted">{short(m.date)}</span>
            </li>
          ))}
        </ol>
      </div>
    </ContentBox>
  );
}

/** AC53: each key result added, dropped or re-targeted since the start, with who and when; a row opens its key result. */
function ScopeList({ rows, change }: { rows: ScopeRow[]; change?: string }) {
  const t = useT();
  const columns: Column<ScopeRow>[] = [
    { key: "kind", header: t("cycleOverview.col.change"), sort: (r) => r.kind, cell: (r) => <span className="text-sm font-semibold text-fg-2" data-scope-kind={r.kind}>{r.kindLabel}</span> },
    { key: "title", header: t("cycleOverview.col.kr"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.title}</span><span className="text-xs text-fg-muted">{r.objective}</span></span> },
    { key: "change", header: t("cycleOverview.col.what"), cell: (r) => <span className="whitespace-nowrap text-sm text-fg-2">{r.change}</span> },
    { key: "by", header: t("cycleOverview.col.by"), sort: (r) => r.by?.name ?? "", cell: (r) => r.by ? <span className="flex items-center gap-2 text-sm text-fg-2"><PersonAvatar initials={r.by.initials} color={r.by.color} size={24} />{r.by.name}</span> : <span className="text-sm text-fg-muted">—</span> },
    { key: "at", header: t("cycleOverview.col.when"), cell: (r) => <span className="whitespace-nowrap text-sm text-fg-2">{r.atLabel}</span> },
  ];
  return (
    <div id="cycle-scope">
      <ListBox<ScopeRow> key={change ?? "all"} boxKey="execution.overview.scope" title={t("cycleOverview.scopeTitle")} sub={t("cycleOverview.scopeSub")} rows={rows} rowKey={(r) => r.id} columns={columns}
        kind="kr" openKey={(r) => (r.kind === "dropped" ? null : `kr:${r.krId}`)} opens={(r) => r.kind !== "dropped"}
        search={{ placeholder: t("cycleOverview.search"), text: (r) => `${r.title} ${r.objective} ${r.by?.name ?? ""}` }}
        filters={[{ key: "change", label: t("cycleOverview.col.change"), options: (["added", "dropped", "retargeted"] as const).map((k) => ({ value: k, label: t(`cycleOverview.kind.${k}`) })), test: (r, v) => r.kind === v }]}
        initialFilters={change && ["added", "dropped", "retargeted"].includes(change) ? { change } : undefined} />
    </div>
  );
}

/** AC53: readiness per team for the running period: key results, on pace, checked in this week, and the next period's plan. */
function TeamReadiness({ rows, next }: { rows: TeamReadyRow[]; next: string | null }) {
  const t = useT();
  const columns: Column<TeamReadyRow>[] = [
    { key: "name", header: t("cycleOverview.col.team"), sort: (r) => r.name, cell: (r) => <span className="text-sm text-fg">{r.name}</span> },
    { key: "krs", header: t("reports.col.krs"), align: "right", sort: (r) => r.krs, cell: (r) => <span className="text-sm text-fg-2">{r.krs}</span> },
    { key: "onPace", header: t("cycleOverview.onPace"), align: "right", sort: (r) => r.onPace ?? -1, cell: (r) => <span className="text-sm text-fg-2">{pct(r.onPace)}</span> },
    { key: "checkedIn", header: t("cycleOverview.col.checkedIn"), align: "right", sort: (r) => r.checkedIn / Math.max(1, r.krs), cell: (r) => <span className="text-sm text-fg-2" data-checked-in>{t("cycleOverview.ofN", { n: r.checkedIn, of: r.krs })}</span> },
    { key: "plan", header: next ? t("cycleOverview.col.plan", { label: next }) : t("cycleOverview.col.planNone"), cell: (r) => <span className="text-sm text-fg-2">{r.plan}</span> },
  ];
  return <ListBox<TeamReadyRow> boxKey="execution.overview.teams" title={t("cycleOverview.teams")} sub={t("cycleOverview.teamsSub")} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false}
    search={{ placeholder: t("cycleOverview.searchTeams"), text: (r) => r.name }} />;
}

/** Close (F10, AC55): for admins and leads of top-level units, each team's readiness: objectives graded, decisions made, retrospective written. */
export function CloseReadiness({ rows }: { rows: ReadinessRow[] }) {
  const t = useT();
  const n = (a: number, of: number) => <span className="text-sm" style={{ color: `var(--st-${a === of ? "on" : "risk"}-tx)` }}>{t("cycleOverview.ofN", { n: a, of })}</span>;
  const columns: Column<ReadinessRow>[] = [
    { key: "name", header: t("cycleOverview.col.team"), sort: (r) => r.name, cell: (r) => <span className="text-sm text-fg">{r.name}</span> },
    { key: "graded", header: t("readiness.graded"), align: "right", sort: (r) => r.graded / r.objectives, cell: (r) => <span data-graded>{n(r.graded, r.objectives)}</span> },
    { key: "decided", header: t("readiness.decided"), align: "right", sort: (r) => r.decided / r.objectives, cell: (r) => <span data-decided>{n(r.decided, r.objectives)}</span> },
    { key: "retro", header: t("readiness.retro"), sort: (r) => (r.retro ? 1 : 0), cell: (r) => <span className="text-sm text-fg-2" data-retro={r.retro}>{t(r.retro ? "readiness.retroDone" : "readiness.retroMissing")}</span> },
    { key: "ready", header: t("readiness.ready"), sort: (r) => (r.ready ? 1 : 0), cell: (r) => <span data-ready={r.ready}><StatusPill status={r.ready ? "on_track" : "not_started"} dot label={t(r.ready ? "readiness.yes" : "readiness.no")} /></span> },
  ];
  const ready = rows.filter((r) => r.ready).length;
  return <ListBox<ReadinessRow> boxKey="execution.close.readiness" title={t("readiness.title")} sub={t("readiness.sub", { n: ready, of: rows.length })} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false}
    search={{ placeholder: t("cycleOverview.searchTeams"), text: (r) => r.name }}
    filters={[{ key: "ready", label: t("readiness.ready"), options: [{ value: "yes", label: t("readiness.yes") }, { value: "no", label: t("readiness.no") }], test: (r, v) => r.ready === (v === "yes") }]} />;
}
