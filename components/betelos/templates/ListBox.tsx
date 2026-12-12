"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { DataTable, type Column } from "../DataTable";
import { KanbanBoard, type KanbanColumn } from "../KanbanBoard";
import { CardGrid } from "../CardGrid";
import { ViewSwitch } from "../ViewSwitch";
import { useItem } from "../drawer/useItem";
import { useApp, useT } from "../Strings";
import { setPref } from "@/lib/db/actions";
import type { Option } from "../Field";
import { DetailDrawer, type DrawerContent } from "./DetailDrawer";

export type ListFilter<R> = { key: string; label: string; options: Option[]; test: (row: R, value: string) => boolean };

/**
 * The one list section: ContentBox + FilterBar (search, filters, count, view switch) + table / board / cards, and the item's DetailDrawer.
 * Give it rows, columns and how to search and filter; give it `detail` and rows open in the drawer (?open=<kind>:<id>).
 */
export function ListBox<R>({ boxKey, title, sub, rows, columns, rowKey, search, filters = [], initialFilters, kind, opens, openKey, detail, indent, tree, board, cards, views: extra = [], linkable = false, action, tools, toolbar, pageBar = false, bare = false, selection, children, view: startView = "table", only = false, onRowClick }: {
  boxKey: string; title: string; sub?: string;
  rows: R[]; columns: Column<R>[]; rowKey: (r: R) => string;
  search: { placeholder: string; text: (r: R) => string };
  filters?: ListFilter<R>[];
  /** Filter values to start with (e.g. from a link). */
  initialFilters?: FilterValues;
  /** Item kind for the drawer URL, e.g. "person" (or per row, e.g. objectives and key results in one tree). Without `detail`, rows still open `kind:id` and the page shows the drawer. */
  kind?: string | ((r: R) => string);
  /** Which rows open the drawer (default: all). */
  opens?: (r: R) => boolean;
  /** The item a row opens when it is not the row itself, e.g. a follow-up row opens its key result ("kr:<id>"). */
  openKey?: (r: R) => string | null;
  detail?: (r: R) => DrawerContent;
  /** Tree indent; ignored while searching or filtering. */
  indent?: (r: R) => number;
  /** Tree rows (each parent before its children): fold and unfold; while searching or filtering, a match keeps its parents. */
  tree?: { parent: (r: R) => string | null; /** Rows that start closed (Open levels). */ closed?: string[] };
  /** Optional board view: columns and which column a row sits in. */
  board?: { columns: KanbanColumn[]; column: (r: R) => string; card: (r: R) => React.ReactNode; onMove?: (r: R, to: string) => void };
  /** Start in this view (and with `only`, show no view switch): e.g. a page tab that is a board. */
  view?: string; only?: boolean;
  /** Optional cards view. */
  cards?: (r: R) => React.ReactNode;
  /** More views (e.g. Timeline, Columns), each rendering the rows that pass search and filters. */
  views?: { value: string; label: string; render: (shown: R[]) => React.ReactNode }[];
  /** Keep the view, search and filters in the link (?view=, ?q=, ?f.<key>=) so a shared link opens the same (AC30). The chosen view is also kept per person (AC26). */
  linkable?: boolean;
  action?: React.ReactNode;
  /** A second toolbar row under the filter bar (group, export, bulk edit). */
  tools?: React.ReactNode;
  /** Page toolbar mode (spec v15): search and filters sit above the box, outside it, with these on the right (the page's view switch and Display). */
  toolbar?: React.ReactNode;
  /** Page toolbar mode with the box's own view switch: search, filters and views above the box (spec v15, one box per page). */
  pageBar?: boolean;
  /** A second box under the page toolbar: no search or filter bar of its own (AC40). */
  bare?: boolean;
  /** While rows are selected: the selection bar (count, Bulk edit) shown over the toolbar's left side (AC42). */
  selection?: React.ReactNode;
  /** Extra content under the table, e.g. a confirm dialog. */
  children?: React.ReactNode;
  /** Rows that go to a page instead of a side window (e.g. All teams opens the team page). */
  onRowClick?: (r: R) => void;
}) {
  const t = useT();
  const { slug, prefs } = useApp();
  const sp = useSearchParams();
  const fromLink = (k: string) => (linkable ? sp.get(k) : null);
  const [q, setQ] = useState(fromLink("q") ?? "");
  const [f, setF] = useState<FilterValues>(() => {
    const linked = Object.fromEntries(filters.map((x) => [x.key, fromLink(`f.${x.key}`)]).filter(([, v]) => v));
    return Object.keys(linked).length ? linked : initialFilters ?? {};
  });
  const shown = useMemo(() => {
    const hit = (r: R) => (!q || search.text(r).toLowerCase().includes(q.toLowerCase())) && filters.every((x) => !f[x.key] || x.test(r, f[x.key]!));
    if (!tree) return rows.filter(hit);
    const byKey = new Map(rows.map((r) => [rowKey(r), r]));
    const keep = new Set<string>();
    for (const r of rows) if (hit(r)) for (let k: string | null = rowKey(r); k && !keep.has(k); k = byKey.has(k) ? tree.parent(byKey.get(k)!) : null) keep.add(k);
    return rows.filter((r) => keep.has(rowKey(r)));
  }, [rows, q, f, search, filters, tree, rowKey]);
  const filtered = !!q || Object.values(f).some(Boolean);

  const views = [{ value: "table", label: t("view.table") }, ...(board ? [{ value: "board", label: t("view.board") }] : []), ...(cards ? [{ value: "cards", label: t("view.cards") }] : []), ...extra.map(({ value, label }) => ({ value, label }))];
  const known = (v: unknown): v is string => typeof v === "string" && views.some((x) => x.value === v);
  const [chosen, setViewState] = useState<string>(() => { const l = fromLink("view"); const p = prefs[`view:${boxKey}`]; return only ? startView : known(l) ? l : known(p) ? p : startView; });
  // With `only`, the page owns the view (its toolbar's view switch), so follow it.
  const view = only ? startView : chosen;
  const setView = (v: string) => { setViewState(v); if (!only) void setPref(slug, `view:${boxKey}`, v); };
  // A linkable list writes its view, search and filters into the address, so the link can be shared as it is.
  useEffect(() => {
    if (!linkable) return;
    const u = new URL(window.location.href);
    const put = (k: string, v: string | null | undefined) => (v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
    if (!only) put("view", view === startView ? null : view);
    put("q", q);
    for (const x of filters) put(`f.${x.key}`, f[x.key]);
    if (u.href !== window.location.href) window.history.replaceState(window.history.state, "", u.href);
  }, [linkable, only, view, q, f, filters, startView]);

  const { selected, close } = useItem();
  const prefix = typeof kind === "string" ? `${kind}:` : null;
  const open = prefix && selected?.startsWith(prefix) ? rows.find((r) => rowKey(r) === selected.slice(prefix.length)) : undefined;
  const onClose = useCallback(() => close(), [close]);
  const kindOf = typeof kind === "function" ? kind : kind ? () => kind : null;
  const itemKey = openKey ?? (kindOf ? (r: R) => (!opens || opens(r) ? `${kindOf(r)}:${rowKey(r)}` : null) : undefined);

  const bar = <FilterBar filterSetId={boxKey} placeholder={search.placeholder} q={q} onQ={setQ}
    filters={filters.map(({ key, label, options }) => ({ key, label, options }))} values={f} onValues={setF}
    count={t("common.showing", { n: shown.length })}
    action={toolbar ? <>{action}{toolbar}</> : <>{views.length > 1 && !only && <ViewSwitch label={t("view.label")} options={views} value={view} onChange={setView} />}{action}</>} />;
  const content = (<>
      {tools && <div className="flex flex-wrap items-center justify-end gap-2 border-b border-line-subtle px-6 py-2" data-list-tools>{tools}</div>}
      {view === "table" && <DataTable label={title} columns={columns} rows={shown} rowKey={rowKey} itemKey={itemKey} onRowClick={onRowClick} indent={filtered ? undefined : indent}
        tree={tree ? { parent: tree.parent, closed: tree.closed, collapseLabel: t("common.collapse"), expandLabel: t("common.expand") } : undefined} memoryKey={tree ? boxKey : undefined} />}
      {view === "board" && board && <KanbanBoard label={title} columns={board.columns} cards={shown} column={board.column} cardKey={rowKey} renderCard={board.card} onMove={board.onMove} itemKey={itemKey} />}
      {view === "cards" && cards && <CardGrid label={title} cards={shown} cardKey={rowKey} renderCard={cards} itemKey={itemKey} />}
      {extra.find((x) => x.value === view)?.render(shown)}
      {children}
      {prefix && detail && <DetailDrawer open={!!open} onClose={onClose} item={open ? detail(open) : null} />}
  </>);
  if (toolbar || pageBar) return (
    <>
      <div data-page-toolbar>{selection ? <div className="flex h-12 items-center gap-3 rounded-control bg-selected px-4" data-selection-bar>{selection}<span className="ml-auto flex items-center gap-3">{toolbar}</span></div> : bar}</div>
      <ContentBox boxKey={boxKey} title={title} sub={sub}>{content}</ContentBox>
    </>
  );
  return <ContentBox boxKey={boxKey} title={title} sub={sub} bar={bare ? undefined : bar}>{content}</ContentBox>;
}
