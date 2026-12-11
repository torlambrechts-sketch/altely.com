"use client";
import { useEffect, useState } from "react";
import { useApp, useT } from "../Strings";
import { Select } from "../Field";
import { EmptyState } from "../EmptyState";
import { PersonAvatar } from "../PersonAvatar";
import { KrStatus } from "./Okr";
import { loadTimeline } from "@/lib/db/historyActions";
import { timeline, TIMELINE_TYPES } from "@/lib/domain/history";
import type { TimelineRow } from "./types";

/** One history line: what happened, to what, by whom and when. Shared by the History tab and Reports › Compare. */
export function TimelineItem({ r }: { r: TimelineRow }) {
  return (
    <li className="flex gap-3 border-b border-line-subtle pb-3 last:border-0" data-timeline={r.type}>
      {r.actor ? <PersonAvatar initials={r.actor.initials} color={r.actor.color} size={24} /> : <span className="h-6 w-6 shrink-0" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-sm">
          <b className="text-fg">{r.title}</b>
          {r.subject && <span className="text-fg-muted">· {r.subject}</span>}
          {r.type === "checkin" && r.status !== undefined && <KrStatus status={r.status ?? null} />}
        </span>
        {r.detail && <span className="text-sm text-fg-2" data-timeline-detail>{r.detail}</span>}
        {r.note && <span className="text-sm text-fg-2">{r.note}</span>}
        <span className="text-xs text-fg-muted">{[r.actor?.name, r.atLabel, r.source].filter(Boolean).join(" · ")}</span>
      </div>
    </li>
  );
}

/** The History tab of an objective or key result (F14): check-ins, changes and comments, newest first, with a type filter. */
export function HistoryTimeline({ on, id }: { on: "objective" | "kr"; id: string }) {
  const t = useT();
  const { slug } = useApp();
  const [rows, setRows] = useState<TimelineRow[] | null>(null);
  const [type, setType] = useState("all");
  useEffect(() => {
    let live = true;
    setRows(null);
    loadTimeline(slug, on, id).then((r) => { if (live) setRows(r); });
    return () => { live = false; };
  }, [slug, on, id]);
  const shown = rows ? timeline(rows, type) : null;
  return (
    <section className="flex flex-col gap-3" data-timeline-list>
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-base font-bold text-fg">{t("history.title")}</h3>
        <Select width="sm" aria-label={t("history.show")} value={type} onChange={setType}
          options={[{ value: "all", label: t("history.type.all") }, ...TIMELINE_TYPES.map((x) => ({ value: x, label: t(`history.type.${x}`) }))]} />
      </div>
      {!shown ? <p className="m-0 text-sm text-fg-muted">{t("common.loading")}</p>
        : !shown.length ? <EmptyState title={t("history.none")} />
        : <ol className="m-0 flex list-none flex-col gap-3 p-0">{shown.map((r) => <TimelineItem key={`${r.type}-${r.id}`} r={r} />)}</ol>}
    </section>
  );
}
