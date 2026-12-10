"use client";
import { useApp, useT } from "../Strings";
import { ListBox } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { Button } from "../Button";
import { ProgressBar } from "../ProgressBar";
import type { ReportGroup } from "../home/types";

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
