"use client";
import { useMemo, useState } from "react";
import { cn } from "./cn";
import { useT } from "./Strings";
import { fromControl, useItemProps } from "./drawer/useItem";

export type Column<R> = {
  key: string;
  header: string;
  cell: (r: R) => React.ReactNode;
  sort?: (r: R) => string | number;
  width?: string;
  align?: "left" | "right" | "center";
};

/** The one table (Plan list look). Group labels are inline pills in the first cell, not group rows. */
export function DataTable<R>({ columns, rows, rowKey, groupPill, indent, label, itemKey, onRowClick }: {
  columns: Column<R>[]; rows: R[]; rowKey: (r: R) => string; groupPill?: (r: R) => React.ReactNode; indent?: (r: R) => number; label: string;
  /** When set, clicking a row opens that item in the drawer and highlights it. */
  itemKey?: (r: R) => string | null;
  /** Otherwise, a row can go somewhere (another dashboard, a person): click or Enter. */
  onRowClick?: (r: R) => void;
}) {
  const t = useT();
  const item = useItemProps();
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const sorted = useMemo(() => {
    const col = sort && columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    return [...rows].sort((a, b) => {
      const x = col.sort!(a), y = col.sort!(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort!.dir;
    });
  }, [rows, sort, columns]);
  return (
    <table className="w-full border-collapse text-sm" aria-label={label}>
      <thead>
        <tr>
          {columns.map((c) => (
            <th key={c.key} style={{ width: c.width }} className={cn("border-b border-line px-3 py-3 whitespace-nowrap text-left text-sm font-semibold text-fg-muted", c.align === "right" && "text-right", c.align === "center" && "text-center")}>
              {c.sort ? (
                <button className="hover:text-accent" onClick={() => setSort((s) => ({ key: c.key, dir: s?.key === c.key ? (s.dir === 1 ? -1 : 1) : 1 }))}>
                  {c.header}{sort?.key === c.key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}
                </button>
              ) : c.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((r) => (
          <tr key={rowKey(r)} {...item(itemKey?.(r))} {...(onRowClick && !itemKey ? { tabIndex: 0, style: { cursor: "pointer" }, onClick: (e: React.MouseEvent) => { if (!fromControl(e)) onRowClick(r); }, onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) onRowClick(r); } } : {})} className="border-b border-line-subtle last:border-0 outline-none hover:bg-page focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent">
            {columns.map((c, i) => (
              <td key={c.key} className={cn("px-3 py-3 align-middle text-fg", c.align === "right" && "text-right", c.align === "center" && "text-center")} style={i === 0 && indent && !sort ? { paddingLeft: 10 + indent(r) * 22 } : undefined}>
                {i === 0 && groupPill ? <span className="flex items-center gap-2">{groupPill(r)}{c.cell(r)}</span> : c.cell(r)}
              </td>
            ))}
          </tr>
        ))}
        {sorted.length === 0 && (
          <tr><td colSpan={columns.length} className="px-3 py-8 text-center text-fg-muted">{t("common.noResults")}</td></tr>
        )}
      </tbody>
    </table>
  );
}
