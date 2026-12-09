"use client";
import { useCallback, useMemo, useState } from "react";
import { ContentBox } from "../ContentBox";
import { FilterBar, type FilterValues } from "../FilterBar";
import { DataTable, type Column } from "../DataTable";
import { KanbanBoard, type KanbanColumn } from "../KanbanBoard";
import { CardGrid } from "../CardGrid";
import { ViewSwitch } from "../ViewSwitch";
import { useItem } from "../drawer/useItem";
import { useT } from "../Strings";
import type { Option } from "../Field";
import { DetailDrawer, type DrawerContent } from "./DetailDrawer";

export type ListFilter<R> = { key: string; label: string; options: Option[]; test: (row: R, value: string) => boolean };

/**
 * The one list section: ContentBox + FilterBar (search, filters, count, view switch) + table / board / cards, and the item's DetailDrawer.
 * Give it rows, columns and how to search and filter; give it `detail` and rows open in the drawer (?open=<kind>:<id>).
 */
export function ListBox<R>({ boxKey, title, sub, rows, columns, rowKey, search, filters = [], initialFilters, kind, detail, indent, board, cards, action, children }: {
  boxKey: string; title: string; sub?: string;
  rows: R[]; columns: Column<R>[]; rowKey: (r: R) => string;
  search: { placeholder: string; text: (r: R) => string };
  filters?: ListFilter<R>[];
  /** Filter values to start with (e.g. from a link). */
  initialFilters?: FilterValues;
  /** Item kind for the drawer URL, e.g. "person". Without `detail`, rows still open `kind:id` and the page shows the drawer. */
  kind?: string;
  detail?: (r: R) => DrawerContent;
  /** Tree indent; ignored while searching or filtering. */
  indent?: (r: R) => number;
  /** Optional board view: columns and which column a row sits in. */
  board?: { columns: KanbanColumn[]; column: (r: R) => string; card: (r: R) => React.ReactNode };
  /** Optional cards view. */
  cards?: (r: R) => React.ReactNode;
  action?: React.ReactNode;
  /** Extra content under the table, e.g. a confirm dialog. */
  children?: React.ReactNode;
}) {
  const t = useT();
  const [q, setQ] = useState("");
  const [f, setF] = useState<FilterValues>(initialFilters ?? {});
  const shown = useMemo(() => rows.filter((r) =>
    (!q || search.text(r).toLowerCase().includes(q.toLowerCase())) && filters.every((x) => !f[x.key] || x.test(r, f[x.key]!))), [rows, q, f, search, filters]);
  const filtered = !!q || Object.values(f).some(Boolean);

  const [view, setView] = useState<"table" | "board" | "cards">("table");
  const views = [{ value: "table", label: t("view.table") }, ...(board ? [{ value: "board", label: t("view.board") }] : []), ...(cards ? [{ value: "cards", label: t("view.cards") }] : [])];

  const { selected, close } = useItem();
  const prefix = kind ? `${kind}:` : null;
  const open = prefix && selected?.startsWith(prefix) ? rows.find((r) => rowKey(r) === selected.slice(prefix.length)) : undefined;
  const onClose = useCallback(() => close(), [close]);
  const itemKey = prefix ? (r: R) => prefix + rowKey(r) : undefined;

  return (
    <ContentBox boxKey={boxKey} title={title} sub={sub}
      bar={<FilterBar filterSetId={boxKey} placeholder={search.placeholder} q={q} onQ={setQ}
        filters={filters.map(({ key, label, options }) => ({ key, label, options }))} values={f} onValues={setF}
        count={t("common.showing", { n: shown.length })}
        action={<>{views.length > 1 && <ViewSwitch label={t("view.label")} options={views} value={view} onChange={(v) => setView(v as typeof view)} />}{action}</>} />}>
      {view === "table" && <DataTable label={title} columns={columns} rows={shown} rowKey={rowKey} itemKey={itemKey} indent={filtered ? undefined : indent} />}
      {view === "board" && board && <KanbanBoard label={title} columns={board.columns} cards={shown} column={board.column} cardKey={rowKey} renderCard={board.card} itemKey={itemKey} />}
      {view === "cards" && cards && <CardGrid label={title} cards={shown} cardKey={rowKey} renderCard={cards} itemKey={itemKey} />}
      {children}
      {prefix && detail && <DetailDrawer open={!!open} onClose={onClose} item={open ? detail(open) : null} />}
    </ContentBox>
  );
}
