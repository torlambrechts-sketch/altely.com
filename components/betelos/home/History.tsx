"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { href } from "../nav";
import { useApp, useT } from "../Strings";
import { Select } from "../Field";
import { EmptyState } from "../EmptyState";
import { ContentBox } from "../ContentBox";
import { PersonAvatar } from "../PersonAvatar";
import { KrStatus } from "./Okr";
import { loadTimeline } from "@/lib/db/historyActions";
import { timeline, TIMELINE_TYPES } from "@/lib/domain/history";
import type { TimelineRow } from "./types";

/** One history line: what happened, to what, by whom and when. Shared by the History tab and Reports › Compare. */
export function TimelineItem({ r }: { r: TimelineRow }) {
  const t = useT();
  return (
    <li className="flex gap-3 border-b border-line-subtle pb-3 last:border-0" data-timeline={r.type}>
      {r.actor ? <PersonAvatar initials={r.actor.initials} color={r.actor.color} size={24} /> : <span className="h-6 w-6 shrink-0" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <b className="text-fg">{r.actor?.name ?? t("history.altely")}</b><span className="text-fg-2">{r.title}</span>
          {r.subject && <span className="text-fg-muted">· {r.subject}</span>}
          {r.type === "checkin" && r.status !== undefined && <KrStatus status={r.status ?? null} />}
        </span>
        {r.detail && <span className="text-sm text-fg-2" data-timeline-detail>{r.detail}</span>}
        {r.note && <span className="text-sm text-fg-2">{r.note}</span>}
        <span className="text-xs text-fg-muted">{[r.atLabel, r.source].filter(Boolean).join(" · ")}</span>
      </div>
    </li>
  );
}

const dayOf = (at: number) => new Date(at).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const isoDay = (at: number) => new Date(at).toISOString().slice(0, 10);

/**
 * The History tab of an objective or key result (F14, spec v17 w-side-history): every change grouped by day, newest first —
 * check-ins (before → after), status changes, edits (a requested target change names its approver) and comments —
 * with a type filter, a "Since" filter and a link to Reports › Compare.
 */
export function HistoryTimeline({ on, id }: { on: "objective" | "kr"; id: string }) {
  const t = useT();
  const { slug } = useApp();
  const [rows, setRows] = useState<TimelineRow[] | null>(null);
  const [type, setType] = useState("all");
  const [since, setSince] = useState("");
  useEffect(() => {
    let live = true;
    setRows(null);
    loadTimeline(slug, on, id).then((r) => { if (live) setRows(r); });
    return () => { live = false; };
  }, [slug, on, id]);
  const all = rows ? timeline(rows, type) : null;
  const shown = all?.filter((r) => !since || isoDay(r.at) >= since) ?? null;
  // "Since": the first day of each month the history covers.
  const months = [...new Set((rows ?? []).map((r) => isoDay(r.at).slice(0, 7)))].sort().reverse().map((m) => `${m}-01`);
  const days: { label: string; rows: TimelineRow[] }[] = [];
  for (const r of shown ?? []) { const label = dayOf(r.at); const last = days.at(-1); if (last?.label === label) last.rows.push(r); else days.push({ label, rows: [r] }); }
  const from = since || (rows?.length ? isoDay(Math.min(...rows.map((r) => r.at))) : new Date().toISOString().slice(0, 10));
  return (
    <section className="flex flex-col gap-4" data-timeline-list>
      <h3 className="sr-only">{t("history.title")}</h3>
      <div className="flex flex-wrap items-center gap-2" data-history-filters>
        <Select width="sm" aria-label={t("history.show")} value={type} onChange={setType}
          options={[{ value: "all", label: t("history.allChanges") }, ...TIMELINE_TYPES.map((x) => ({ value: x, label: t(`history.type.${x}`) }))]} />
        <Select width="sm" aria-label={t("history.since")} value={since} onChange={setSince}
          options={[{ value: "", label: t("history.sinceAll") }, ...months.map((m) => ({ value: m, label: `${t("history.since")} ${new Date(`${m}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}` }))]} />
      </div>
      {!shown ? <p className="m-0 text-sm text-fg-muted">{t("common.loading")}</p>
        : !shown.length ? <EmptyState title={t("history.none")} />
        : days.map((d) => (
          <div key={d.label} className="flex flex-col gap-3" data-history-day>
            <h4 className="m-0 text-xs font-extrabold uppercase tracking-caps text-fg-muted">{d.label}</h4>
            <ol className="m-0 flex list-none flex-col gap-3 p-0">{d.rows.map((r) => <TimelineItem key={`${r.type}-${r.id}`} r={r} />)}</ol>
          </div>
        ))}
      <Link prefetch={false} href={href(slug, `reports?tab=compare&from=${from}&to=${new Date().toISOString().slice(0, 10)}`, null)} className="self-start rounded-control text-sm font-semibold text-accent outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent" data-history-compare>{t("history.compare")}</Link>
    </section>
  );
}

/** Settings › OKRs › Cycle › History (F1, AC46–AC48): who changed the cycle's settings and periods, and what Altely changed by itself. */
export function CycleHistory({ rows }: { rows: TimelineRow[] }) {
  const t = useT();
  return (
    <ContentBox boxKey="cycle-history" title={t("cycleHistory.title")} sub={t("cycleHistory.sub")}>
      {rows.length
        ? <ol className="m-0 flex list-none flex-col gap-3 p-0" aria-label={t("cycleHistory.title")}>{rows.map((r) => <TimelineItem key={r.id} r={r} />)}</ol>
        : <EmptyState title={t("cycleHistory.empty")} />}
    </ContentBox>
  );
}
