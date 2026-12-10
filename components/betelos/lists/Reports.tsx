"use client";
import { useApp, useT } from "../Strings";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { Button } from "../Button";
import { ProgressBar } from "../ProgressBar";
import type { ReportGroup, ReviewObjective, AttentionRow } from "../home/types";
import { PersonAvatar } from "../PersonAvatar";
import { KrStatus } from "../home/Okr";

const pct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n}%`);
const toneOf = (r: number | null) => (r === null ? "ns" : r >= 80 ? "on" : r >= 50 ? "risk" : "off");

/** A report table (F11): one line per pillar, team or period with progress, health and check-in discipline. Rows open nothing; filters are search only. */
export function ReportTable({ boxKey, title, sub, rows, first, score = false, action }: { boxKey: string; title: string; sub?: string; rows: ReportGroup[]; first: string; score?: boolean; action?: React.ReactNode }) {
  const t = useT();
  const columns: Column<ReportGroup>[] = [
    { key: "name", header: first, sort: (r) => r.name, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.name}</span><span className="text-xs text-fg-muted">{r.sub}</span></span> },
    { key: "krs", header: t("reports.col.krs"), align: "right", sort: (r) => r.krs, cell: (r) => <span className="text-sm text-fg-2">{r.krs}</span> },
    { key: "progress", header: t("reports.col.progress"), sort: (r) => r.progress, cell: (r) => <span className="flex items-center gap-2"><ProgressBar value={r.progress} status="on_track" width={80} label={t("okr.progressOf", { n: r.progress })} /><span className="text-sm text-fg-2">{r.progress}%</span></span> },
    { key: "health", header: t("reports.col.health"), cell: (r) => <span className="whitespace-nowrap text-sm text-fg-2" data-report-health>{t("reports.healthLine", { on: r.on, risk: r.risk, off: r.off, none: r.none })}</span> },
    { key: "rate", header: t("reports.col.rate"), align: "right", sort: (r) => r.rate ?? -1, cell: (r) => <b className="text-sm" style={{ color: `var(--st-${toneOf(r.rate)}-tx)` }} data-report-rate>{pct(r.rate)}</b> },
    { key: "avgRate", header: t("reports.col.avgRate"), align: "right", sort: (r) => r.avgRate ?? -1, cell: (r) => <span className="text-sm text-fg-2">{pct(r.avgRate)}</span> },
    ...(score ? [{ key: "score", header: t("reports.col.score"), align: "right" as const, sort: (r: ReportGroup) => r.score ?? -1, cell: (r: ReportGroup) => <span className="text-sm text-fg-2" data-report-score>{r.score === null || r.score === undefined ? "—" : r.score.toFixed(1)}</span> }] : []),
  ];
  return <ListBox<ReportGroup> boxKey={boxKey} title={title} sub={sub} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false} action={action}
    search={{ placeholder: t("reports.search"), text: (r) => `${r.name} ${r.sub}` }} />;
}

/** Downloads a report as CSV (UTF-8, opens in Excel and Sheets). */
export function ExportButton({ what, period, label }: { what: "krs" | "teams"; period?: string | null; label: string }) {
  const { slug } = useApp();
  return <Button onClick={() => { window.location.href = `/${slug}/reports/export?what=${what}${period ? `&period=${period}` : ""}`; }}>{label}</Button>;
}

/** Board pack (F11): print the page or save it as PDF from the browser's print dialog. */
export function PrintButton({ label }: { label: string }) {
  return <Button variant="primary" onClick={() => window.print()}>{label}</Button>;
}

/** Mid-cycle review: objectives against the expected pace, furthest behind first. */
export function ReviewObjectives({ rows }: { rows: ReviewObjective[] }) {
  const t = useT();
  const columns: Column<ReviewObjective>[] = [
    { key: "title", header: t("review.objective"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.title}</span><span className="text-xs text-fg-muted">{r.unitName}</span></span> },
    { key: "progress", header: t("review.progress"), sort: (r) => r.progress, cell: (r) => <span className="flex items-center gap-2"><ProgressBar value={r.progress} status={r.gap >= 0 ? "on_track" : r.gap >= -15 ? "at_risk" : "off_track"} width={80} label={t("okr.progressOf", { n: r.progress })} /><span className="text-sm text-fg-2">{r.progress}%</span></span> },
    { key: "expected", header: t("review.expected"), align: "right", sort: (r) => r.expected, cell: (r) => <span className="text-sm text-fg-2">{r.expected}%</span> },
    { key: "gap", header: t("review.gap"), align: "right", sort: (r) => r.gap, cell: (r) => <b className="text-sm" data-review-gap style={{ color: `var(--st-${r.gap >= 0 ? "on" : r.gap >= -15 ? "risk" : "off"}-tx)` }}>{r.gap > 0 ? "+" : r.gap < 0 ? "−" : ""}{Math.abs(r.gap)}</b> },
  ];
  return <ListBox<ReviewObjective> boxKey="reports.review.objectives" title={t("review.objectives")} sub={t("review.expectedHelp")} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false}
    search={{ placeholder: t("reports.search"), text: (r) => `${r.title} ${r.unitName}` }} />;
}

/** Mid-cycle review: key results that need attention and why; a row opens the key result. */
export function AttentionList({ rows }: { rows: AttentionRow[] }) {
  const t = useT();
  const columns: Column<AttentionRow>[] = [
    { key: "title", header: t("okr.col.kr"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.title}</span><span className="text-xs text-fg-muted">{r.unitName}</span></span> },
    { key: "owner", header: t("okr.owner"), cell: (r) => (r.owner ? <span className="flex items-center gap-2 text-sm text-fg-2"><PersonAvatar initials={r.owner.initials} color={r.owner.color} size={24} />{r.owner.name}</span> : null) },
    { key: "status", header: t("okr.col.status"), cell: (r) => <KrStatus status={r.status} /> },
    { key: "why", header: t("review.attention"), cell: (r) => <span className="text-sm text-fg-2" data-attention>{r.reasons.join(" · ")}</span> },
  ];
  return <ListBox<AttentionRow> boxKey="reports.review.attention" title={t("review.attention")} rows={rows} rowKey={(r) => r.id} columns={columns} kind="kr"
    search={{ placeholder: t("reports.search"), text: (r) => `${r.title} ${r.unitName} ${r.reasons.join(" ")}` }} />;
}
