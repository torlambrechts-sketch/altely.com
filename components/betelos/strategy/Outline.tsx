"use client";
import { useMemo, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { Timeline } from "../Timeline";
import { ColumnBrowser } from "../ColumnBrowser";
import { Select } from "../Field";
import { setObjectiveDue } from "@/lib/db/okrEditActions";
import { objectiveTone, monthTicks } from "@/lib/domain/timeline";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ProgressBar } from "../ProgressBar";
import { Chip, Supports } from "../home/TeamTree";
import { Avatars, StatusMark } from "../home/Okr";
import { FollowUpCount } from "../home/FollowUps";
import type { KrRow, ObjectiveRow } from "../home/types";

type Row =
  | { key: string; parent: null; kind: "obj"; obj: ObjectiveRow }
  | { key: string; parent: string; kind: "kr"; kr: KrRow };

const STATUSES = ["on_track", "at_risk", "off_track", "none"] as const;
const bar = (s: KrRow["status"]) => s ?? "not_started";

/**
 * Execution › Outline: objectives with their key results as one tree, across the chosen units.
 * Columns: what it is (unit, what it supports), progress (value of target), people, the latest check-in. Key results open the drawer.
 */
export function OutlineTree({ objectives, krs, boxKey = "execution.outline", title, linkable = false }: { objectives: ObjectiveRow[]; krs: KrRow[]; boxKey?: string; title?: string; linkable?: boolean }) {
  const t = useT();
  const byId = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const rows = useMemo<Row[]>(() => objectives.flatMap((o) => [
    { key: o.id, parent: null, kind: "obj", obj: o } as Row,
    ...o.krIds.flatMap((id) => (byId.get(id) ? [{ key: id, parent: o.id, kind: "kr", kr: byId.get(id)! } as Row] : [])),
  ]), [objectives, byId]);
  const krCount = rows.filter((r) => r.kind === "kr").length;

  const columns: Column<Row>[] = [
    { key: "name", header: t("outline.col.name"), cell: (r) => r.kind === "obj"
      ? <span className="flex flex-col gap-1 py-1">
          <span className="flex items-center gap-2"><Chip kind="obj" label={t("home.objective")} /><b className="text-fg">{r.obj.title}</b></span>
          <span className="flex items-center gap-2 whitespace-nowrap text-xs text-fg-muted">{r.obj.supportedBy !== undefined
            ? <span data-supported-by={r.obj.supportedBy}>{t(r.obj.supportedBy === 0 ? "company.supportedBy0" : r.obj.supportedBy === 1 ? "company.supportedBy1" : "company.supportedBy", { n: r.obj.supportedBy })}</span>
            : <><span>{r.obj.unitName}</span>{r.obj.supports && <><span aria-hidden>·</span><Supports obj={r.obj} /></>}</>}</span>
        </span>
      : <span className="flex items-center gap-2"><StatusMark status={r.kr.status} /><span className="text-fg">{r.kr.title}</span></span> },
    { key: "progress", header: t("outline.col.progress"), cell: (r) => r.kind === "obj"
      ? (r.obj.progress !== undefined ? <span className="flex items-center gap-2 whitespace-nowrap text-xs text-fg-muted"><ProgressBar value={r.obj.progress} status="not_started" width={96} label={t("okr.progressOf", { n: r.obj.progress })} />{r.obj.progress}%</span> : null)
      : <span className="flex flex-col gap-1 whitespace-nowrap">
          <span className="text-xs font-bold" style={{ color: `var(--st-${r.kr.tone}-tx)` }}>{r.kr.valueShort ?? r.kr.valueText}</span>
          <ProgressBar value={r.kr.progress} status={bar(r.kr.status)} width={120} label={t("okr.progressOf", { n: r.kr.progress })} />
        </span> },
    { key: "people", header: t("outline.col.people"), cell: (r) => {
      const ps = r.kind === "kr" ? [...(r.kr.owner ? [r.kr.owner] : []), ...r.kr.contributors] : r.obj.owner ? [r.obj.owner] : [];
      return ps.length ? <Avatars people={ps} size={24} /> : null;
    } },
    { key: "last", header: t("outline.col.last"), cell: (r) => {
      if (r.kind !== "kr") return null;
      const c = r.kr.history[0];
      if (!c) return <span className="text-fg-muted">—</span>;
      return <span className="block max-w-48 truncate text-sm text-fg-2" title={c.note || undefined}><b className="font-semibold text-fg">{c.atLabel.split(" ")[0]}</b>{c.note ? ` · ${c.note}` : ` · ${c.valueText}`}</span>;
    } },
    { key: "follow", header: t("follow.column"), cell: (r) => r.kind === "kr" ? <FollowUpCount kr={r.kr} /> : null },
  ];

  const filters: ListFilter<Row>[] = [{
    key: "status", label: t("outline.status"), options: STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) })),
    test: (r, v) => r.kind === "kr" && (r.kr.status ?? "none") === v,
  }];

  return (
    <ListBox<Row> boxKey={boxKey} title={title ?? t("outline.title")}
      sub={[t(objectives.length === 1 ? "home.tree.obj1" : "home.tree.objN", { n: objectives.length }), t(krCount === 1 ? "home.tree.kr1" : "home.tree.krN", { n: krCount })].join(" · ")}
      rows={rows} rowKey={(r) => r.key} columns={columns}
      search={{ placeholder: t("outline.search"), text: (r) => (r.kind === "obj" ? `${r.obj.title} ${r.obj.unitName}` : r.kr.title) }}
      filters={filters} kind={(r) => r.kind} linkable={linkable}
      views={[
        { value: "timeline", label: t("view.timeline"), render: (shown) => <OkrTimeline objectives={shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : []))} byId={byId} /> },
        { value: "columns", label: t("view.columns"), render: (shown) => <OkrColumns objectives={shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : []))} byId={byId} /> },
      ]}
      tree={{ parent: (r) => r.parent }} />
  );
}

/** Timeline view (AC28): objectives across the period; drag a bar's end to move the due date (History, Undo). */
function OkrTimeline({ objectives, byId }: { objectives: ObjectiveRow[]; byId: Map<string, KrRow> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const first = objectives.find((o) => o.startOn && o.endOn);
  if (!first) return <p className="m-0 px-6 py-4 text-sm text-fg-muted">{t("timeline.empty")}</p>;
  const range = { start: first.startOn!, end: first.endOn! };
  return <Timeline label={t("view.timeline")} rows={objectives} rowKey={(o) => o.id} range={range} ticks={monthTicks(range.start, range.end)} todayLabel={t("timeline.today")}
    itemKey={(o) => `obj:${o.id}`}
    name={(o) => <span className="flex flex-col"><b className="truncate font-semibold text-fg">{o.title}</b><span className="truncate text-xs text-fg-muted">{[o.unitName, t("timeline.due", { date: o.dueOn ?? "" })].filter(Boolean).join(" · ")}</span></span>}
    bar={(o) => ({ due: o.dueOn ?? range.end, tone: objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null)), canMove: !!o.canEdit })}
    handleLabel={(o, due) => t("timeline.handle", { title: o.title, date: due })}
    onMove={(o, due) => { void run(() => setObjectiveDue(slug, o.id, due)); }} />;
}

/** Columns view (AC29): choose Team or Owner, then an objective, then its key results. */
function OkrColumns({ objectives, byId }: { objectives: ObjectiveRow[]; byId: Map<string, KrRow> }) {
  const t = useT();
  const { open } = useItem();
  const [by, setBy] = useState<"team" | "owner">("team");
  const [group, setGroup] = useState<string | null>(null);
  const [obj, setObj] = useState<string | null>(null);
  const keyOf = (o: ObjectiveRow) => (by === "team" ? o.unitId ?? "" : o.owner?.id ?? "-");
  const labelOf = (o: ObjectiveRow) => (by === "team" ? o.unitName ?? "" : o.owner?.name ?? t("columns.noOwner"));
  const groups = [...new Map(objectives.map((o) => [keyOf(o), { key: keyOf(o), label: labelOf(o), count: objectives.filter((x) => keyOf(x) === keyOf(o)).length }])).values()].sort((a, b) => a.label.localeCompare(b.label));
  const inGroup = objectives.filter((o) => keyOf(o) === group);
  const sel = inGroup.find((o) => o.id === obj);
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 px-6 py-3 text-sm text-fg-2">
        <span>{t("columns.startWith")}</span>
        <Select width="sm" aria-label={t("columns.startWith")} value={by} onChange={(v) => { setBy(v as "team" | "owner"); setGroup(null); setObj(null); }} options={[{ value: "team", label: t("columns.team") }, { value: "owner", label: t("columns.owner") }]} />
      </div>
      <ColumnBrowser label={t("view.columns")} columns={[
        { title: t(by === "team" ? "columns.team" : "columns.owner"), items: groups, selected: group, onSelect: (k) => { setGroup(k); setObj(null); }, empty: t("columns.none") },
        { title: t("columns.objectives"), items: inGroup.map((o) => ({ key: o.id, label: o.title, sub: o.owner?.name, count: o.krIds.length })), selected: obj, onSelect: setObj, empty: t("columns.pickGroup") },
        { title: t("columns.krs"), items: (sel?.krIds ?? []).flatMap((id) => { const k = byId.get(id); return k ? [{ key: k.id, label: k.title, sub: k.valueShort ?? k.valueText }] : []; }), selected: null, onSelect: (k) => open(`kr:${k}`), empty: t("columns.pickObjective") },
      ]} />
    </div>
  );
}
