"use client";
import { useApp, useT } from "../Strings";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { Button } from "../Button";
import { ProgressBar } from "../ProgressBar";
import type { ReportGroup, ReviewObjective, AttentionRow } from "../home/types";
import { PersonAvatar } from "../PersonAvatar";
import { KrStatus } from "../home/Okr";
import { useState } from "react";
import { ContentBox } from "../ContentBox";
import { draftReviewSummary } from "@/lib/db/draftActions";
import type { ReviewDraft } from "@/lib/domain/drafts";
import { useWrite } from "../useWrite";
import { EmptyState } from "../EmptyState";
import { publishReview } from "@/lib/db/reviewActions";

const pct = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `${n}%`);
const toneOf = (r: number | null) => (r === null ? "ns" : r >= 80 ? "on" : r >= 50 ? "risk" : "off");

/** A report table (F11): one line per pillar, team or period with progress, health and check-in discipline. Rows open nothing; filters are search only. */
export function ReportTable({ boxKey, title, sub, rows, first, score = false, action, pageBar = false, search = true }: { pageBar?: boolean; /** Off when the report filter line sits above (F11). */ search?: boolean; boxKey: string; title: string; sub?: string; rows: ReportGroup[]; first: string; score?: boolean; action?: React.ReactNode }) {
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
  return <ListBox<ReportGroup> boxKey={boxKey} title={title} sub={sub} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false} action={action} pageBar={pageBar}
    bare={!search} search={{ placeholder: t("reports.search"), text: (r) => `${r.name} ${r.sub}` }} />;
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
    { key: "trend", header: t("review.trend"), align: "right", sort: (r) => r.trend ?? 0, cell: (r) => <span className="text-sm text-fg-2" data-review-trend>{r.trend == null ? "—" : `${r.trend > 0 ? "+" : r.trend < 0 ? "−" : ""}${Math.abs(r.trend)}`}</span> },
    { key: "gap", header: t("review.gap"), align: "right", sort: (r) => r.gap, cell: (r) => <b className="text-sm" data-review-gap style={{ color: `var(--st-${r.gap >= 0 ? "on" : r.gap >= -15 ? "risk" : "off"}-tx)` }}>{r.gap > 0 ? "+" : r.gap < 0 ? "−" : ""}{Math.abs(r.gap)}</b> },
  ];
  const pace = (r: ReviewObjective) => (r.gap >= 0 ? "on" : r.gap >= -15 ? "risk" : "off");
  const owners = [...new Set(rows.map((r) => r.owner).filter((x): x is string => !!x))].sort();
  const filters: ListFilter<ReviewObjective>[] = [
    { key: "status", label: t("review.paceFilter"), options: ["on", "risk", "off"].map((v) => ({ value: v, label: t(`review.pace.${v}`) })), test: (r, v) => pace(r) === v },
    { key: "owner", label: t("outline.owner"), options: owners.map((o) => ({ value: o, label: o })), test: (r, v) => r.owner === v },
  ];
  return <ListBox<ReviewObjective> boxKey="reports.review.objectives" title={t("review.objectives")} sub={t("review.expectedHelp")} rows={rows} rowKey={(r) => r.id} columns={columns} opens={() => false} pageBar filters={filters}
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
  return <ListBox<AttentionRow> boxKey="reports.review.attention" title={t("review.attention")} rows={rows} rowKey={(r) => r.id} columns={columns} kind="kr" bare
    search={{ placeholder: t("reports.search"), text: (r) => `${r.title} ${r.unitName} ${r.reasons.join(" ")}` }} />;
}

/** Drafted review (F10/F11): what moved, what is at risk and why, decisions needed. Marked as drafted; copy to use it. */
export function ReviewDraftBox({ period, canPublish = false }: { period?: string; /** Leads and admins publish the review (AC24). */ canPublish?: boolean }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [d, setD] = useState<{ draft: ReviewDraft; source: "ai" | "rules" } | null>(null);
  const [busy, setBusy] = useState(false);
  const make = async () => { setBusy(true); const r = await draftReviewSummary(slug, period); setBusy(false); if (r.ok) setD({ draft: r.draft, source: r.source }); };
  const text = d ? (["moved", "atRisk", "decisions"] as const).map((k) => `${t(`drafts.${k}`)}\n${(d.draft[k].length ? d.draft[k] : [t("drafts.none")]).map((x) => `- ${x}`).join("\n")}`).join("\n\n") : "";
  return (
    <ContentBox boxKey="reports.review.draft" title={t("drafts.reviewTitle")} sub={t("drafts.reviewSub")}
      actions={<span className="flex gap-2" data-no-print>{d && canPublish && period && <Button variant="primary" onClick={() => run(() => publishReview(slug, period, d.draft))}>{t("review.publish")}</Button>}{d && <Button onClick={() => navigator.clipboard?.writeText(text)}>{t("drafts.copy")}</Button>}<Button variant={d ? "outline" : "primary"} onClick={make} disabled={busy}>{t(busy ? "drafts.drafting" : d ? "drafts.redraft" : "drafts.draftReview")}</Button></span>}>
      {d ? <div className="flex flex-col gap-4 p-6 text-sm" data-review-draft={d.source}>
        <p className="m-0 text-xs text-fg-muted">{t(d.source === "ai" ? "drafts.reviewMarkAi" : "drafts.reviewMarkRules")}</p>
        {(["moved", "atRisk", "decisions"] as const).map((k) => <section key={k} className="flex flex-col gap-1" data-draft-section={k}>
          <h3 className="m-0 text-sm font-semibold text-fg">{t(`drafts.${k}`)}</h3>
          {d.draft[k].length ? <ul className="m-0 flex flex-col gap-1 pl-4 text-fg-2">{d.draft[k].map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="m-0 text-fg-muted">{t("drafts.none")}</p>}
        </section>)}
      </div> : <p className="m-0 p-6 text-sm text-fg-muted">{t("drafts.reviewEmpty")}</p>}
    </ContentBox>
  );
}

export type PublishedReview = { id: string; moved: string[]; atRisk: string[]; decisions: string[]; by: string; atLabel: string };

/** Published mid-cycle reviews (F10, AC24): what was decided, as it was published. Board viewers see these, not the live draft. */
export function PublishedReviews({ rows }: { rows: PublishedReview[] }) {
  const t = useT();
  return (
    <ContentBox boxKey="reports.review.published" title={t("review.published")} sub={String(rows.length)}>
      {rows.length ? <div className="flex flex-col divide-y divide-line-subtle">
        {rows.map((r) => <article key={r.id} className="flex flex-col gap-3 p-6 text-sm" data-published-review>
          <p className="m-0 text-xs text-fg-muted">{t("review.publishedBy", { date: r.atLabel, name: r.by })}</p>
          {(["moved", "atRisk", "decisions"] as const).map((k) => <section key={k} className="flex flex-col gap-1">
            <h3 className="m-0 text-sm font-semibold text-fg">{t(`drafts.${k}`)}</h3>
            {r[k].length ? <ul className="m-0 flex flex-col gap-1 pl-4 text-fg-2">{r[k].map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="m-0 text-fg-muted">{t("drafts.none")}</p>}
          </section>)}
        </article>)}
      </div> : <EmptyState title={t("review.noneYet")} />}
    </ContentBox>
  );
}
