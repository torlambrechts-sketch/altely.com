"use client";
import * as Popover from "@radix-ui/react-popover";
import { useEffect, useMemo, useState } from "react";
import { useApp, useT } from "../Strings";
import { useWrite } from "../useWrite";
import { useItem } from "../drawer/useItem";
import { Timeline } from "../Timeline";
import { ColumnBrowser } from "../ColumnBrowser";
import { Field, Select, TextInput } from "../Field";
import { Modal } from "../Modal";
import { ObjectiveForm, KrForm } from "../home/OkrEdit";
import { Button } from "../Button";
import { BoxTools } from "../ContentBox";
import { CardGrid, CardKicker, CardTitle } from "../CardGrid";
import { StatusPill } from "../StatusPill";
import { OUTLINE_GROUPS, groupObjectives, cardOrder, type OutlineGroup } from "@/lib/domain/outline";
import { setPref } from "@/lib/db/actions";
import { objectivesVersion } from "@/lib/db/presenceActions";
import { useRouter } from "next/navigation";
import { DisplayMenu, DisplaySection } from "../PageToolbar";
import { setObjectiveDue, bulkUpdateKrs, linkSupports } from "@/lib/db/okrEditActions";
import { krWork } from "@/lib/db/initiativeActions";
import { href } from "../nav";
import { CADENCES } from "@/lib/domain/enums";
import { objectiveTone, monthTicks } from "@/lib/domain/timeline";
import { ListBox, type ListFilter } from "../templates/ListBox";
import type { Column } from "../DataTable";
import { ProgressBar } from "../ProgressBar";
import { Chip, Supports } from "../home/TeamTree";
import { Avatars, StatusMark, KrStatus } from "../home/Okr";
import { FollowUpCount } from "../home/FollowUps";
import type { KrRow, ObjectiveRow, OkrOptions } from "../home/types";
import { filterOptions } from "@/lib/domain/okrFilters";

type Row =
  | { key: string; parent: null; kind: "group"; label: string; n: number }
  | { key: string; parent: string | null; kind: "obj"; obj: ObjectiveRow }
  | { key: string; parent: string; kind: "kr"; kr: KrRow };

const STATUSES = ["on_track", "at_risk", "off_track", "none"] as const;
const PILL = { on: "on_track", risk: "at_risk", off: "off_track", done: "completed", ns: "not_started" } as const;
const bar = (s: KrRow["status"]) => s ?? "not_started";

type Pillars = Record<string, { key: string; label: string; order: number }>;
type Field = "progress" | "status" | "confidence" | "people" | "last" | "follow";
const FIELDS: Field[] = ["progress", "status", "confidence", "people", "last", "follow"];
type SortBy = "status" | "progress" | "due" | "owner";

/**
 * The OKR list (Execution › Table, Cards, Timeline, Columns; Strategy › Company OKRs): objectives with their key results as one tree in one box.
 * The page toolbar above the box holds search, filter, the page's view switch (`switcher`) and Display (group by, sort, fields).
 * Groups (strategic priority, team, owner, status) are collapsible sections in the box (AC40). Selecting key results shows the
 * selection bar with Bulk edit over the toolbar; Esc clears it (AC42). Export lives in the page header's ⋯ menu.
 */
export function OutlineTree({ objectives, krs, boxKey = "execution.outline", title, linkable = false, view = "table", switcher, pillars = {}, group: startGroup = "none", groups = OUTLINE_GROUPS, options }: {
  objectives: ObjectiveRow[]; krs: KrRow[]; boxKey?: string; title?: string; linkable?: boolean;
  view?: "table" | "cards" | "timeline" | "columns"; switcher?: React.ReactNode; pillars?: Pillars; group?: OutlineGroup; groups?: readonly OutlineGroup[];
  /** Form choices: with them, the Columns view adds objectives and key results ("+" rows) and links with ⌥ L. */ options?: OkrOptions;
}) {
  const t = useT();
  const { slug, people = [], prefs } = useApp();
  const { run } = useWrite();
  const byId = useMemo(() => new Map(krs.map((k) => [k.id, k])), [krs]);
  const [group, setGroupState] = useState<OutlineGroup>(startGroup);
  const [hidden, setHidden] = useState<Set<Field>>(() => new Set(((prefs[`fields:${boxKey}`] as string | undefined) ?? "").split(",").filter((x): x is Field => (FIELDS as string[]).includes(x))));
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [owner, setOwner] = useState("");
  const [due, setDue] = useState("");
  const [cadence, setCadence] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("status");
  const setGroup = (g: OutlineGroup) => {
    setGroupState(g); void setPref(slug, `group:${boxKey}`, g);
    if (linkable) { const u = new URL(window.location.href); if (g === startGroup) u.searchParams.delete("group"); else u.searchParams.set("group", g); window.history.replaceState(window.history.state, "", u.href); }
  };
  const toggleField = (f: Field) => setHidden((h) => { const n = new Set(h); if (n.has(f)) n.delete(f); else n.add(f); void setPref(slug, `fields:${boxKey}`, [...n].join(",")); return n; });
  // Esc clears the selection (AC42).
  useEffect(() => {
    if (!picked.size) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setPicked(new Set()); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picked.size]);
  const rows = useMemo<Row[]>(() => groupObjectives(objectives, group, (id) => byId.get(id)?.status ?? null, t("columns.noOwner"), (id) => pillars[id] ?? null, t("outline.noPillar")).flatMap((g) => [
    ...(group === "none" ? [] : [{ key: `group:${g.key}`, parent: null, kind: "group", label: g.label.startsWith("okr.tone.") ? t(g.label) : g.label, n: g.objectives.length } as Row]),
    ...g.objectives.flatMap((o) => [
      { key: o.id, parent: group === "none" ? null : `group:${g.key}`, kind: "obj", obj: o } as Row,
      ...o.krIds.flatMap((id) => (byId.get(id) ? [{ key: id, parent: o.id, kind: "kr", kr: byId.get(id)! } as Row] : [])),
    ]),
  ]), [objectives, byId, group, t, pillars]);
  const pick = (id: string, on: boolean) => setPicked((p) => { const n = new Set(p); if (on) n.add(id); else n.delete(id); return n; });
  const clear = () => { setPicked(new Set()); setOwner(""); setDue(""); setCadence(""); };
  const apply = () => { void run(() => bulkUpdateKrs(slug, [...picked], { ownerId: owner || undefined, dueOn: due || undefined, cadence: cadence || undefined })).then(clear); };
  const sortCards = (objs: ObjectiveRow[]) => [...objs].sort(cardOrder(sortBy, (o) => objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))));
  const krCount = rows.filter((r) => r.kind === "kr").length;

  const allColumns: Column<Row>[] = [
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
          {r.kr.canEdit && <input type="checkbox" aria-label={t("bulk.pick", { title: r.kr.title })} checked={picked.has(r.kr.id)} onClick={(e) => e.stopPropagation()} onChange={(e) => pick(r.kr.id, e.target.checked)} className="h-4 w-4 accent-(--color-accent)" />}
          <StatusMark status={r.kr.status} /><span className="text-fg">{r.kr.title}</span></span> },
    { key: "progress", header: t("outline.col.progress"), cell: (r) => r.kind === "group" ? null : r.kind === "obj"
      ? (r.obj.progress !== undefined ? <span className="flex items-center gap-2 whitespace-nowrap text-xs text-fg-muted"><ProgressBar value={r.obj.progress} status="not_started" width={96} label={t("okr.progressOf", { n: r.obj.progress })} />{r.obj.progress}%</span> : null)
      : <span className="flex flex-col gap-1 whitespace-nowrap">
          <span className="text-xs font-bold" style={{ color: `var(--st-${r.kr.tone}-tx)` }}>{r.kr.valueShort ?? r.kr.valueText}</span>
          <ProgressBar value={r.kr.progress} status={bar(r.kr.status)} width={120} label={t("okr.progressOf", { n: r.kr.progress })} />
        </span> },
    // P2: status (with the override marker) and confidence for each key result.
    { key: "status", header: t("outline.col.status"), cell: (r) => r.kind === "kr" ? <KrStatus status={r.kr.status} override={r.kr.override} progress={r.kr.progress} /> : null },
    { key: "confidence", header: t("outline.col.confidence"), align: "right", cell: (r) => r.kind === "kr" ? <span className="text-sm text-fg-2" data-confidence>{r.kr.confidence ?? "—"}</span> : null },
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
  const columns = allColumns.filter((c) => !hidden.has(c.key as Field));

  // Owners of the objectives and key results in the list, for the Owner filter (P2).
  // AC26/AC41: the same Status, Owner and Team filters as every other Execution view.
  const { owners, teams } = filterOptions([...objectives, ...krs]);
  const filters: ListFilter<Row>[] = [{
    key: "status", label: t("outline.status"), options: STATUSES.map((s) => ({ value: s, label: t(`okr.status.${s}`) })),
    test: (r, v) => r.kind === "kr" && (r.kr.status ?? "none") === v,
  }, {
    key: "owner", label: t("outline.owner"), options: owners,
    test: (r, v) => (r.kind === "kr" ? r.kr.owner?.id === v : r.kind === "obj" ? r.obj.owner?.id === v : false),
  }, {
    key: "team", label: t("kanban.team"), options: teams,
    test: (r, v) => (r.kind === "kr" ? r.kr.unitId === v : r.kind === "obj" ? r.obj.unitId === v : false),
  }];
  const objs = (shown: Row[]) => shown.flatMap((r) => (r.kind === "obj" ? [r.obj] : []));

  const display = (
    <DisplayMenu>
      {(view === "table" || view === "cards") && groups.length > 1 && <DisplaySection label={t("display.group")}>
        <Select width="md" aria-label={t("outline.group")} value={group} onChange={(v) => setGroup(v as OutlineGroup)} options={groups.map((g) => ({ value: g, label: t(`outline.group.${g}`) }))} />
      </DisplaySection>}
      {view === "cards" && <DisplaySection label={t("display.sort")}>
        <Select width="md" aria-label={t("cards.sort")} value={sortBy} onChange={(v) => setSortBy(v as SortBy)} options={(["status", "progress", "due", "owner"] as const).map((k) => ({ value: k, label: t(`cards.sort.${k}`) }))} />
      </DisplaySection>}
      {view === "table" && <DisplaySection label={t("display.fields")}>
        {FIELDS.map((f) => <label key={f} className="flex items-center gap-2 text-sm text-fg"><input type="checkbox" checked={!hidden.has(f)} onChange={() => toggleField(f)} className="h-4 w-4 accent-(--color-accent)" />{t(f === "follow" ? "follow.column" : `outline.col.${f}`)}</label>)}
      </DisplaySection>}
      {(view === "timeline" || view === "columns") && <span className="text-sm text-fg-muted">{t("display.none")}</span>}
    </DisplayMenu>
  );
  const selection = picked.size > 0 && view === "table" ? <>
    <b className="whitespace-nowrap text-sm text-fg" data-selection-count>{t("bulk.picked", { n: picked.size })}</b>
    <Popover.Root>
      <Popover.Trigger asChild><Button variant="primary">{t("bulk.edit")}</Button></Popover.Trigger>
      <Popover.Portal>
        <Popover.Content sideOffset={6} align="start" aria-label={t("bulk.edit")} className="z-50 flex w-(--size-popover) flex-col gap-3 rounded-control border border-line bg-surface p-4 text-sm text-fg-2 shadow-pop" data-bulk-bar>
          <Select width="md" aria-label={t("bulk.owner")} value={owner} onChange={setOwner} placeholder={t("bulk.owner")} options={people.map((p) => ({ value: p.id, label: p.name }))} />
          <label className="flex flex-col gap-1">{t("bulk.due")}<TextInput type="date" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <Select width="md" aria-label={t("bulk.cadence")} value={cadence} onChange={setCadence} placeholder={t("bulk.cadence")} options={CADENCES.map((c) => ({ value: c, label: t(`okrEdit.cadence.${c}`) }))} />
          <Button variant="primary" disabled={!owner && !due && !cadence} onClick={apply}>{t("bulk.applyAll")}</Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
    <Button variant="ghost" onClick={clear}>{t("bulk.clear")}</Button>
  </> : undefined;

  return (
    <ListBox<Row> boxKey={boxKey} title={title ?? t("outline.title")}
      sub={[t(objectives.length === 1 ? "home.tree.obj1" : "home.tree.objN", { n: objectives.length }), t(krCount === 1 ? "home.tree.kr1" : "home.tree.krN", { n: krCount })].join(" · ")}
      rows={rows} rowKey={(r) => r.key} columns={columns}
      search={{ placeholder: t("outline.search"), text: (r) => (r.kind === "group" ? r.label : r.kind === "obj" ? `${r.obj.title} ${r.obj.unitName}` : r.kr.title) }}
      filters={filters} kind={(r) => r.kind} opens={(r) => r.kind !== "group"} linkable={linkable}
      view={view} only toolbar={<>{switcher}{display}</>} selection={selection}
      views={[
        // AC40: with a group, one section of cards per group (in the same box); otherwise one grid.
        { value: "cards", label: t("view.cards"), render: (shown) => {
          const grid = (os: ObjectiveRow[], label: string) => <CardGrid label={label} cards={sortCards(os)} cardKey={(o) => o.id} itemKey={(o) => `obj:${o.id}`}
          renderCard={(o) => <span className="flex flex-col gap-2" data-objective-card={o.title}>
            <CardKicker right={<StatusPill status={PILL[objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))]} label={t(`okr.tone.${objectiveTone(o.krIds.map((id) => byId.get(id)?.status ?? null))}`)} dot />}>{o.unitName}</CardKicker>
            <CardTitle>{o.title}</CardTitle>
            {o.progress !== undefined && <ProgressBar value={o.progress} status="not_started" width={160} label={t("okr.progressOf", { n: o.progress })} />}
            <span className="text-xs text-fg-muted">{[o.owner?.name, t(o.krIds.length === 1 ? "home.tree.kr1" : "home.tree.krN", { n: o.krIds.length }), o.dueOn].filter(Boolean).join(" · ")}</span>
          </span>} />;
          if (!shown.some((r) => r.kind === "group")) return grid(objs(shown), t("view.cards"));
          const sections: { key: string; label: string; os: ObjectiveRow[] }[] = [];
          for (const r of shown) { if (r.kind === "group") sections.push({ key: r.key, label: r.label, os: [] }); else if (r.kind === "obj") sections.at(-1)?.os.push(r.obj); }
          return <div className="flex flex-col gap-6">{sections.filter((x) => x.os.length).map((x) => (
            <section key={x.key} className="flex flex-col gap-3" data-card-group={x.label}><h3 className="m-0 text-sm font-semibold text-fg">{x.label}</h3>{grid(x.os, x.label)}</section>
          ))}</div>;
        } },
        { value: "timeline", label: t("view.timeline"), render: (shown) => <OkrTimeline objectives={objs(shown)} byId={byId} /> },
        { value: "columns", label: t("view.columns"), render: (shown) => <OkrColumns objectives={objs(shown)} byId={byId} options={options} /> },
      ]}
      tree={{ parent: (r) => r.parent }} />
  );
}

/** Timeline view (AC28): objectives across the period; drag a bar's end to move the due date (History, Undo). */
function OkrTimeline({ objectives, byId }: { objectives: ObjectiveRow[]; byId: Map<string, KrRow> }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const router = useRouter();
  // AC28: someone else moving a bar shows here too: poll the objectives' stamp and refresh when it moves.
  useEffect(() => {
    let seen = "", alive = true;
    const tick = async () => { const v = await objectivesVersion(slug).catch(() => ""); if (!alive || !v) return; if (seen && v !== seen) router.refresh(); seen = v; };
    void tick();
    const id = setInterval(tick, 4000);
    return () => { alive = false; clearInterval(id); };
  }, [slug, router]);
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
function OkrColumns({ objectives, byId, options }: { objectives: ObjectiveRow[]; byId: Map<string, KrRow>; options?: OkrOptions }) {
  const t = useT();
  const { open } = useItem();
  const [adding, setAdding] = useState<"obj" | "kr" | null>(null);
  const [linking, setLinking] = useState<ObjectiveRow | null>(null);
  const [by, setBy] = useState<"team" | "owner">("team");
  const [group, setGroup] = useState<string | null>(null);
  const [obj, setObj] = useState<string | null>(null);
  // F2: the fourth column lists the chosen key result's initiatives (its Work).
  const [kr, setKr] = useState<string | null>(null);
  const [work, setWork] = useState<{ kr: string; rows: { id: string; title: string; status: string; unitName: string }[] } | null>(null);
  const { slug } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!kr) return;
    let alive = true;
    void krWork(slug, kr, byId.get(kr)?.progress ?? 0).then((w) => { if (alive) setWork({ kr, rows: w.rows }); }).catch(() => {});
    return () => { alive = false; };
  }, [slug, kr, byId]);
  const keyOf = (o: ObjectiveRow) => (by === "team" ? o.unitId ?? "" : o.owner?.id ?? "-");
  const labelOf = (o: ObjectiveRow) => (by === "team" ? o.unitName ?? "" : o.owner?.name ?? t("columns.noOwner"));
  const groups = [...new Map(objectives.map((o) => [keyOf(o), { key: keyOf(o), label: labelOf(o), count: objectives.filter((x) => keyOf(x) === keyOf(o)).length }])).values()].sort((a, b) => a.label.localeCompare(b.label));
  const inGroup = objectives.filter((o) => keyOf(o) === group);
  const sel = inGroup.find((o) => o.id === obj);
  return (
    <div className="flex flex-col">
      <BoxTools>
        <span className="text-sm text-fg-2">{t("columns.startWith")}</span>
        <Select width="sm" aria-label={t("columns.startWith")} value={by} onChange={(v) => { setBy(v as "team" | "owner"); setGroup(null); setObj(null); setKr(null); }} options={[{ value: "team", label: t("columns.team") }, { value: "owner", label: t("columns.owner") }]} />
      </BoxTools>
      <ColumnBrowser label={t("view.columns")} columns={[
        { title: t(by === "team" ? "columns.team" : "columns.owner"), items: groups, selected: group, onSelect: (k) => { setGroup(k); setObj(null); setKr(null); }, empty: t("columns.none") },
        { title: t("columns.objectives"), items: inGroup.map((o) => ({ key: o.id, label: o.title, sub: o.owner?.name, count: o.krIds.length })), selected: obj, onSelect: (k) => { setObj(k); setKr(null); }, empty: t("columns.pickGroup"),
          // "+" adds an objective to the team chosen on the left; ⌥ L links an objective to another team's key result (F5).
          add: by === "team" && group && options?.units.some((u) => u.value === group) ? { label: t("columns.addObjective"), onAdd: () => setAdding("obj") } : undefined,
          onLink: options ? (k) => { const o = inGroup.find((x) => x.id === k); if (o?.canEdit) setLinking(o); } : undefined },
        { title: t("columns.krs"), items: (sel?.krIds ?? []).flatMap((id) => { const k = byId.get(id); return k ? [{ key: k.id, label: k.title, sub: k.valueShort ?? k.valueText }] : []; }), selected: kr, onSelect: setKr, empty: t("columns.pickObjective"), add: sel?.canEdit ? { label: t("columns.addKr"), onAdd: () => setAdding("kr") } : undefined },
        { title: t("columns.initiatives"), items: kr && work?.kr === kr ? work.rows.map((r) => ({ key: r.id, label: r.title, sub: [t(`init.status.${r.status}`), r.unitName].join(" · ") })) : [], selected: null,
          onSelect: (k) => router.push(href(slug, `strategy?tab=initiatives&open=init:${k}`, null)), empty: kr ? (work?.kr === kr ? t("columns.noWork") : t("common.loading")) : t("columns.pickKr"),
          action: kr ? { label: t("columns.openKr"), onClick: () => open(`kr:${kr}`) } : undefined },
      ]} />
      <p className="m-0 px-6 py-2 text-xs text-fg-muted">{t("columns.linkHint")}</p>
      {options && adding === "obj" && group && <ObjectiveForm open onOpenChange={(o) => !o && setAdding(null)} options={options} defaultUnitId={group} />}
      {adding === "kr" && sel && <KrForm open onOpenChange={(o) => !o && setAdding(null)} objectiveId={sel.id} />}
      {linking && options && <LinkForm obj={linking} options={options} onClose={() => setLinking(null)} />}
    </div>
  );
}

/** ⌥ L in Columns: link an objective to a key result of another team's objective (its "supports" link). */
function LinkForm({ obj, options, onClose }: { obj: ObjectiveRow; options: OkrOptions; onClose: () => void }) {
  const t = useT();
  const { slug } = useApp();
  const { run } = useWrite();
  const [kr, setKr] = useState(obj.supportsKrId ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = async (e: React.FormEvent) => { e.preventDefault(); const r = await run(() => linkSupports(slug, obj.id, kr)); if (r.ok) onClose(); else setError(r.message); };
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={t("columns.linkTitle", { title: obj.title })}>
      <form onSubmit={save} className="flex flex-col gap-4" data-link-form>
        <Field label={t("columns.linkTo")}><Select value={kr} placeholder={t("columns.linkPick")} onChange={(v) => { setKr(v); setError(null); }} options={options.krs.filter((k) => !obj.krIds.includes(k.value))} /></Field>
        {error && <p role="alert" className="m-0 text-sm text-danger-fg">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>{t("common.cancel")}</Button><Button type="submit" variant="primary">{t("columns.link")}</Button></div>
      </form>
    </Modal>
  );
}
