"use client";
import { useMemo, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { Timeline } from "../Timeline";
import { ColumnBrowser } from "../ColumnBrowser";
import { Select, TextInput } from "../Field";
import { Button } from "../Button";
import { CardGrid, CardKicker, CardTitle } from "../CardGrid";
import { StatusPill } from "../StatusPill";
import { OUTLINE_GROUPS, groupObjectives, outlineCsv, cardOrder, type OutlineGroup } from "@/lib/domain/outline";
import { setObjectiveDue, bulkUpdateKrs } from "@/lib/db/okrEditActions";
import { CADENCES } from "@/lib/domain/enums";
import { objectiveTone, monthTicks } from "@/lib/domain/timeline";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ProgressBar } from "../ProgressBar";
import { Chip, Supports } from "../home/TeamTree";
import { Avatars, StatusMark } from "../home/Okr";
import { FollowUpCount } from "../home/FollowUps";
import type { KrRow, ObjectiveRow } from "../home/types";

type Row =
  | { key: string; parent: null; kind: "group"; label: string; n: number }
  | { key: string; parent: string | null; kind: "obj"; obj: ObjectiveRow }
  | { key: string; parent: string; kind: "kr"; kr: KrRow };

const STATUSES = ["on_track", "at_risk", "off_track", "none"] as const;
const PILL = { on: "on_track", risk: "at_risk", off: "off_track", done: "completed", ns: "not_started" } as const;
const bar = (s: KrRow["status"]) => s ?? "not_started";

/**
 * Execution › Outline: objectives with their key results as one tree, across the chosen units.
 * Columns: what it is (unit, what it supports), progress (value of target), people, the latest check-in. Key results open the drawer.
 */
export function OutlineTree({ objectives, krs, boxKey = "execution.outline", title, linkable = false }: { objectives: ObjectiveRow[]; krs: KrRow[]; boxKey?: string; title?: string; linkable?: boolean }) {
  const t = useT();
  const { slug, people = [] } = useApp();
  const { run } = useWrite();
  const byId = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const [group, setGroup] = useState<OutlineGroup>("none");
  const [bulk, setBulk] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [owner, setOwner] = useState("");
  const [due, setDue] = useState("");
  const [cadence, setCadence] = useState("");
  const [sortBy, setSortBy] = useState<"status" | "progress" | "due" | "owner">("status");
  const rows = useMemo<Row[]>(() => groupObjectives(objectives, group, (id) => byId.get(id)?.status ?? null, t("columns.noOwner")).flatMap((g) => [
    ...(group === "none" ? [] : [{ key: `group:${g.key}`, parent: null, kind: "group", label: g.label.startsWith("okr.tone.") ? t(g.label) : g.label, n: g.objectives.length } as Row]),
    ...g.objectives.flatMap((o) => [
      { key: o.id, parent: group === "none" ? null : `group:${g.key}`, kind: "obj", obj: o } as Row,
      ...o.krIds.flatMap((id) => (byId.get(id) ? [{ key: id, parent: o.id, kind: "kr", kr: byId.get(id)! } as Row] : [])),
    ]),
  ]), [objectives, byId, group, t]);
  const pick = (id: string, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  const download = () => {
    const csv = outlineCsv(objectives, new Map(krs.map((k) => [k.id, { ...k, lastCheckIn: k.history[0]?.atLabel ?? "" }])), ["export.type", "export.title", "export.team", "export.owner", "export.value", "export.progress", "export.status", "export.last"].map((k) => t(k)));
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "okrs.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  const apply = () => { void run(() => bulkUpdateKrs(slug, [...picked], { ownerId: owner || undefined, dueOn: due || undefined, cadence: cadence || undefined })).then(() => { setPicked(new Set()); setBulk(false); setOwner(""); setDue(""); setCadence(""); }); };
  const sortCards = (objs: ObjectiveRow[]) => [...objs].sort(cardOrder(sortBy, (o) => objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))));
  const krCount = rows.filter((r) => r.kind === "kr").length;

  const columns: Column<Row>[] = [
    { key: "name", header: t("outline.col.name"), cell: (r) => r.kind === "group"
      ? <span className="flex items-center gap-2 py-1" data-outline-group={r.label}><b className="text-fg">{r.label}</b><span className="text-xs text-fg-muted">{t(r.n === 1 ? "home.tree.obj1" : "home.tree.objN", { n: r.n })}</span></span>
      : r.kind === "obj"
      ? <span className="flex flex-col gap-1 py-1">
          <span className="flex items-center gap-2"><Chip kind="obj" label={t("home.objective")} /><b className="text-fg">{r.obj.title}</b></span>
          <span className="flex items-center gap-2 whitespace-nowrap text-xs text-fg-muted">{r.obj.supportedBy !== undefined
            ? <span data-supported-by={r.obj.supportedBy}>{t(r.obj.supportedBy === 0 ? "company.supportedBy0" : r.obj.supportedBy === 1 ? "company.supportedBy1" : "company.supportedBy", { n: r.obj.supportedBy })}</span>
            : <><span>{r.obj.unitName}</span>{r.obj.supports && <><span aria-hidden>·</span><Supports obj={r.obj} /></>}</>}</span>
        </span>
      : <span className="flex items-center gap-2">
          {bulk && r.kr.canEdit && <input type="checkbox" aria-label={t("bulk.pick", { title: r.kr.title })} checked={picked.has(r.kr.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => pick(r.kr.id, e.target.checked)} className="h-4 w-4 accent-(--color-accent)" />}
          <StatusMark status={r.kr.status} /><span className="text-fg">{r.kr.title}</span></span> },
    { key: "progress", header: t("outline.col.progress"), cell: (r) => r.kind === "group" ? null : r.kind === "obj"
      ? (r.obj.progress !== undefined ? <span className="flex items-center gap-2 whitespace-nowrap text-xs text-fg-muted"><ProgressBar value={r.obj.progress} status="not_started" width={96} label={t("okr.progressOf", { n: r.obj.progress })} />{r.obj.progress}%</span> : null)
      : <span className="flex flex-col gap-1 whitespace-nowrap">
          <span className="text-xs font-bold" style={{ color: `var(--st-${r.kr.tone}-tx)` }}>{r.kr.valueShort ?? r.kr.valueText}</span>
          <ProgressBar value={r.kr.progress} status={bar(r.kr.status)} width={120} label={t("okr.progressOf", { n: r.kr.progress })} />
        </span> },
    { key: "people", header: t("outline.col.people"), cell: (r) => {
      if (r.kind === "group") return null;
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
      search={{ placeholder: t("outline.search"), text: (r) => (r.kind === "group" ? r.label : r.kind === "obj" ? `${r.obj.title} ${r.obj.unitName}` : r.kr.title) }}
      filters={filters} kind={(r) => r.kind} opens={(r) => r.kind !== "group"} linkable={linkable}
      tools={<span className="flex items-center gap-2" data-outline-tools>
        <Select width="md" aria-label={t("outline.group")} value={group} onChange={(v) => setGroup(v as OutlineGroup)} options={OUTLINE_GROUPS.map((g) => ({ value: g, label: t(`outline.group.${g}`) }))} />
        <Button onClick={download}>{t("outline.export")}</Button>
        <Button onClick={() => { setBulk(!bulk); setPicked(new Set()); }} aria-pressed={bulk}>{t(bulk ? "bulk.cancel" : "bulk.edit")}</Button>
      </span>}
      views={[
        { value: "cards", label: t("view.cards"), render: (shown) => <div className="flex flex-col"><div className="flex justify-end px-6 pt-3"><Select width="md" aria-label={t("cards.sort")} value={sortBy} onChange={(v) => setSortBy(v as typeof sortBy)} options={(["status", "progress", "due", "owner"] as const).map((k) => ({ value: k, label: t(`cards.sort.${k}`) }))} /></div><CardGrid label={t("view.cards")} cards={sortCards(shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : [])))} cardKey={(o) => o.id} itemKey={(o) => `obj:${o.id}`}
          renderCard={(o) => <span className="flex flex-col gap-2" data-objective-card={o.title}>
            <CardKicker right={<StatusPill status={PILL[objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))]} label={t(`okr.tone.${objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))}`)} dot />}>{o.unitName}</CardKicker>
            <CardTitle>{o.title}</CardTitle>
            {o.progress !== undefined && <ProgressBar value={o.progress} status="not_started" width={160} label={t("okr.progressOf", { n: o.progress })} />}
            <span className="text-xs text-fg-muted">{[o.owner?.name, t(o.krIds.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: o.krIds.length }), o.dueOn].filter(Boolean).join(" · ")}</span>
          </span>} /></div> },
        { value: "timeline", label: t("view.timeline"), render: (shown) => <OkrTimeline objectives={shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : []))} byId={byId} /> },
        { value: "columns", label: t("view.columns"), render: (shown) => <OkrColumns objectives={shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : []))} byId={byId} /> },
      ]}
      tree={{ parent: (r) => r.parent }}>
      {bulk && <div className="flex items-center gap-3 border-t border-line-subtle px-6 py-3 text-sm text-fg-2" data-bulk-bar>
        <span>{t("bulk.picked", { n: picked.size })}</span>
        <Select width="sm" aria-label={t("bulk.owner")} value={owner} onChange={setOwner} placeholder={t("bulk.owner")} options={people.map((p) => ({ value: p.id, label: p.name }))} />
        <label className="flex items-center gap-2">{t("bulk.due")}<TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
        <Select width="sm" aria-label={t("bulk.cadence")} value={cadence} onChange={setCadence} placeholder={t("bulk.cadence")} options={CADENCES.map((c) => ({ value: c, label: t(`okrEdit.cadence.${c}`) }))} />
        <Button variant="primary" disabled={!picked.size || (!owner && !due && !cadence)} onClick={apply}>{t("bulk.applyAll")}</Button>
      </div>}
    </ListBox>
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
