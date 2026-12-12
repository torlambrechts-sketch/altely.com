"use client";
import { useEffect, useMemo, useState } from "react";
import { setPref } from "@/lib/db/actions";
import { cn } from "./cn";
import { useApp, useT } from "./Strings";
import { fromControl, useItemProps } from "./drawer/useItem";
import { Icon } from "./Icon";
import { treeInfo } from "./tree";

export type Column<R> = {
  key: string;
  header: string;
  cell: (r: R) => React.ReactNode;
  sort?: (r: R) => string | number;
  width?: string;
  align?: "left" | "right" | "center";
};

/** The one table (Plan list look). Group labels are inline pills in the first cell, not group rows. */
export function DataTable<R>({ columns, rows, rowKey, groupPill, indent, tree, label, itemKey, onRowClick, memoryKey }: {
  columns: Column<R>[]; rows: R[]; rowKey: (r: R) => string; groupPill?: (r: R) => React.ReactNode; indent?: (r: R) => number; label: string;
  /** Tree rows (given in tree order): each row's parent key. Rows with children get a toggle (click, or ← → on the row); sorting is off. */
  tree?: { parent: (r: R) => string | null; collapseLabel: string; expandLabel: string; /** F22 Open levels: these rows start closed (replaces the remembered state whenever the list changes). */ closed?: string[] };
  /** When set, clicking a row opens that item in the drawer and highlights it. */
  itemKey?: (r: R) => string | null;
  /** Otherwise, a row can go somewhere (another dashboard, a person): click or Enter. */
  onRowClick?: (r: R) => void;
  /** PLAT-AC-45: remember which tree groups this person closed (user_prefs `open:<key>`). */
  memoryKey?: string;
}) {
  const t = useT();
  const item = useItemProps();
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const { prefs, slug } = useApp();
  const prefKey = memoryKey ? `open:${memoryKey}` : null;
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    const saved = prefKey ? prefs[prefKey] : null;
    return new Set(Array.isArray(saved) ? saved.filter((x): x is string => typeof x === "string") : []);
  });
  const closedKey = tree?.closed?.join(",");
  useEffect(() => { if (closedKey !== undefined) setCollapsed(new Set(closedKey ? closedKey.split(",") : [])); }, [closedKey]);
  const info = useMemo(() => (tree ? treeInfo(rows, rowKey, tree.parent, collapsed) : null), [rows, rowKey, tree, collapsed]);
  const toggle = (k: string, open?: boolean) => {
    const n = new Set(collapsed);
    if (open ?? n.has(k)) n.delete(k); else n.add(k);
    setCollapsed(n);
    if (prefKey) void setPref(slug, prefKey, [...n].slice(0, 200));
  };
  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!col?.sort || tree) return rows.filter((r) => !info?.get(rowKey(r))?.hidden);
    return [...rows].sort((a, b) => {
      const x = col.sort!(a), y = col.sort!(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort!.dir;
    });
  }, [rows, sort, columns, tree, info, rowKey]);
  return (
    <table role={tree ? "treegrid" : undefined} className="w-full border-collapse text-sm" aria-label={label}>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key} style={{ width: c.width }} className={cn("border-b border-line px-3 py-3 whitespace-nowrap text-left text-sm font-semibold text-fg-muted", c.align === "right" && "text-right", c.align === "center" && "text-center")}>
              {c.sort && !tree ? (
                <button className="hover:text-accent" onClick={() => setSort((s) => ({ key: c.key, dir: s?.key === c.key ? (s.dir === 1 ? -1 : 1) : 1 }))}>
                  {c.header}{sort?.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                </button>
              ) : c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((r) => {
          const k = rowKey(r);
          const ti = info?.get(k);
          const open = ti?.hasChildren ? !collapsed.has(k) : undefined;
          const rowProps = item(itemKey?.(r));
          const nav = onRowClick && !itemKey ? { tabIndex: 0, style: { cursor: "pointer" }, onClick: (e: React.MouseEvent) => { if (!fromControl(e)) onRowClick(r); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(r); } } : {};
          // In a tree every row can take focus, so ← → can fold it.
          const treeKeys = ti ? {
            tabIndex: 0, "aria-level": ti.depth + 1, "aria-expanded": open,
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.target !== e.currentTarget) return;
              if (ti.hasChildren && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); toggle(k, e.key === "ArrowRight"); return; }
              (rowProps as { onKeyDown?: (e: React.KeyboardEvent) => void }).onKeyDown?.(e);
            },
          } : {};
          const indentPx = ti ? 10 + ti.depth * 24 : indent && !sort ? 10 + indent(r) * 22 : undefined;
          return (
            <tr key={k} data-row={k} {...rowProps} {...nav} {...treeKeys} className="border-b border-line-subtle last:border-0 outline-none hover:bg-page">
              {columns.map((c, i) => (
                <td key={c.key} className={cn("px-3 py-3 align-middle text-fg", c.align === "right" && "text-right", c.align === "center" && "text-center")} style={i === 0 && indentPx !== undefined ? { paddingLeft: indentPx } : undefined}>
                  {i === 0 && tree ? (
                    <span className="flex items-center gap-2">
                      {ti?.hasChildren
                        ? <button type="button" onClick={() => toggle(k)} aria-label={open ? tree.collapseLabel : tree.expandLabel} aria-expanded={open} tabIndex={-1} className="grid h-6 w-6 shrink-0 place-items-center rounded-control text-fg-muted hover:bg-soft hover:text-accent"><Icon name={open ? "chevron-down" : "chevron-right"} size={16} /></button>
                        : <span className="w-6 shrink-0" aria-hidden />}
                      {groupPill?.(r)}{c.cell(r)}
                    </span>
                  ) : i === 0 && groupPill ? <span className="flex items-center gap-2">{groupPill(r)}{c.cell(r)}</span> : c.cell(r)}
                </td>
              ))}
            </tr>
          );
        })}
        {sorted.length === 0 && (
          <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-fg-muted">{t("common.noResults")}</td></tr>
        )}
      </tbody>
    </table>
  );
}
