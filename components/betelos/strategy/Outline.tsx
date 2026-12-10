"use client";
import { useMemo } from "react";
import { useT } from "../Strings";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ProgressBar } from "../ProgressBar";
import { Chip, Supports } from "../home/TeamTree";
import { Avatars } from "../home/Okr";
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
export function OutlineTree({ objectives, krs, boxKey = "execution.outline", title }: { objectives: ObjectiveRow[]; krs: KrRow[]; boxKey?: string; title?: string }) {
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
      : <span className="flex items-center gap-2"><Chip kind="kr" label={t("okr.kr")} /><span className="text-fg">{r.kr.title}</span></span> },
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
    { key: "follow", header: t("follow.column"), cell: (r) => r.kind === "kr" ? <FollowUpCount kr={r.kr} /> : null },
    { key: "last", header: t("outline.col.last"), cell: (r) => {
      if (r.kind !== "kr") return null;
      const c = r.kr.history[0];
      if (!c) return <span className="text-fg-muted">—</span>;
      return <span className="block max-w-48 truncate text-sm text-fg-2" title={c.note || undefined}><b className="font-semibold text-fg">{c.atLabel.split(" ")[0]}</b>{c.note ? ` · ${c.note}` : ` · ${c.valueText}`}</span>;
    } },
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
      filters={filters} kind={(r) => r.kind}
      tree={{ parent: (r) => r.parent }} />
  );
}
