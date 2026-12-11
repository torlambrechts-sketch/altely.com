"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, useT } from "../Strings";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ContentBox } from "../ContentBox";
import { EmptyState } from "../EmptyState";
import { Button } from "../Button";
import { TextInput } from "../Field";
import { KrStatus } from "../home/Okr";
import { TimelineItem } from "../home/History";
import type { CompareRow, TimelineRow } from "../home/types";

const dayLabel = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Reports › Compare (F14, AC14): every key result on two dates (value, status, change) and the edits in between. The dates live in the link. */
export function CompareDates({ from, to, period, rows, changes }: { from: string; to: string; period: string; rows: CompareRow[]; changes: TimelineRow[] }) {
  const t = useT();
  const { slug } = useApp();
  const router = useRouter();
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);
  const go = (e: React.FormEvent) => { e.preventDefault(); router.push(`/${slug}/reports?tab=compare&from=${a}&to=${b}`); };
  const value = (text: string, status: CompareRow["fromStatus"]) => <span className="flex items-center gap-2 whitespace-nowrap"><span className="text-sm text-fg">{text}</span><KrStatus status={status} /></span>;
  const columns: Column<CompareRow>[] = [
    { key: "kr", header: t("compare.col.kr"), sort: (r) => r.title, cell: (r) => <span className="flex flex-col py-1"><span className="text-sm text-fg">{r.title}</span><span className="text-xs text-fg-muted">{r.objective}</span></span> },
    { key: "team", header: t("compare.col.team"), sort: (r) => r.unitName, cell: (r) => <span className="whitespace-nowrap text-sm text-fg-2">{r.unitName}</span> },
    { key: "from", header: t("compare.col.from", { date: dayLabel(from) }), cell: (r) => <span data-compare-from>{value(r.fromText, r.fromStatus)}</span> },
    { key: "to", header: t("compare.col.to", { date: dayLabel(to) }), cell: (r) => <span data-compare-to>{value(r.toText, r.toStatus)}</span> },
    { key: "delta", header: t("compare.col.delta"), align: "right", sort: (r) => r.delta, cell: (r) => <b className="whitespace-nowrap text-sm" data-compare-delta style={{ color: r.delta > 0 ? "var(--st-on-tx)" : r.delta < 0 ? "var(--st-off-tx)" : "var(--fg-muted)" }}>{t("compare.points", { n: r.delta > 0 ? `+${r.delta}` : r.delta })}</b> },
    { key: "checkIns", header: t("compare.col.checkIns"), align: "right", sort: (r) => r.checkIns, cell: (r) => <span className="text-sm text-fg-2">{r.checkIns}</span> },
    { key: "by", header: t("compare.col.by"), cell: (r) => <span className="whitespace-nowrap text-sm text-fg-2" data-compare-by>{r.changedBy ?? "—"}</span> },
  ];
  const filters = useMemo<ListFilter<CompareRow>[]>(() => [
    { key: "moved", label: t("compare.filter.moved"), options: ["status", "up", "down", "none"].map((v) => ({ value: v, label: t(`compare.moved.${v}`) })),
      test: (r, v) => (v === "status" ? r.fromStatus !== r.toStatus : v === "up" ? r.delta > 0 : v === "down" ? r.delta < 0 : r.delta === 0 && r.fromStatus === r.toStatus) },
  ], [t]);
  const moved = rows.filter((r) => r.delta !== 0 || r.fromStatus !== r.toStatus).length;
  return <>
    <ListBox<CompareRow> boxKey="reports.compare.krs" title={t("compare.krs")} sub={t("compare.summary", { moved, n: rows.length, status: rows.filter((r) => r.fromStatus !== r.toStatus).length, checkIns: rows.reduce((s, r) => s + r.checkIns, 0) })}
      rows={rows} rowKey={(r) => r.id} columns={columns} kind="kr" search={{ placeholder: t("compare.search"), text: (r) => `${r.title} ${r.objective} ${r.unitName}` }} filters={filters} pageBar
      // From and To sit in the toolbar (spec v16 Reports › Compare); the dates are in the link.
      action={<form className="flex items-center gap-2" onSubmit={go} data-compare-form aria-label={t("compare.sub", { period, from: dayLabel(from), to: dayLabel(to) })}>
        <label className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-fg-muted">{t("compare.from")}<TextInput type="date" value={a} onChange={(e) => setA(e.target.value)} required /></label>
        <label className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold text-fg-muted">{t("compare.to")}<TextInput type="date" value={b} onChange={(e) => setB(e.target.value)} required /></label>
        <Button type="submit" variant="primary">{t("compare.go")}</Button>
      </form>} />
    <ContentBox boxKey="reports.compare.changes" title={t("compare.changes")} sub={t("compare.changesSub")}>
      {changes.length ? <ol className="m-0 flex list-none flex-col gap-3 p-6" data-compare-changes>{changes.map((r) => <TimelineItem key={r.id} r={r} />)}</ol>
        : <EmptyState title={t("compare.noChanges")} />}
    </ContentBox>
  </>;
}
