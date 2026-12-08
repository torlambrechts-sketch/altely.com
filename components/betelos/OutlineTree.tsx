"use client";
import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Icon } from "./Icon";
import { useT } from "./Strings";
import { useItemProps, fromControl, selectedStyle } from "./drawer/useItem";

export type OutlineNode = { id: string; parentId: string | null; depth: number; label: React.ReactNode; cells: React.ReactNode[]; actions?: React.ReactNode; itemKey?: string };

/** Foldable tree table (Plan outline). Nodes come in display order with their depth. */
export function OutlineTree({ nodes, headers, label, branches, branchesInHeader, select, grouped }: { nodes: OutlineNode[]; headers: string[]; label: string;
  /** Rows pick their item into a panel on the page (value = picked item key) instead of opening the item drawer. */
  select?: { value: string | null; onSelect: (key: string) => void };
  /** Each top-level node and its children in a card of its own (navy border when it holds the selection); columns line up via `widths`. */
  grouped?: { widths: string[] };
  /** "Branches" menu above the tree: expand all, or collapse to the top level (prototype expand / collapse). */
  branches?: { label: string; expand: string; collapse: string };
  /** Put the expand / collapse-all control in the Name header (over the row chevrons) instead of a row of its own. */
  branchesInHeader?: boolean }) {
  const t = useT();
  const drawer = useItemProps();
  const item = (key: string | undefined) => !select || !key ? drawer(key) : {
    "data-item": key, "data-selected": select.value === key || undefined, tabIndex: 0, "aria-selected": select.value === key,
    onClick: (e: React.MouseEvent) => { if (!fromControl(e)) select.onSelect(key); },
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) select.onSelect(key); },
    style: { cursor: "pointer", ...(select.value === key ? selectedStyle : {}) },
  };
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const hasKids = new Set(nodes.map((n) => n.parentId).filter(Boolean) as string[]);
  const hidden = new Set<string>();
  for (const n of nodes) if (n.parentId && (folded.has(n.parentId) || hidden.has(n.parentId))) hidden.add(n.id);
  const toggle = (id: string) => setFolded((f) => { const x = new Set(f); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const top = nodes.filter((n) => n.depth === 0 && hasKids.has(n.id)).map((n) => n.id);
  const parentOf = new Map(nodes.map((n) => [n.id, n.parentId]));
  const isUnder = (n: OutlineNode, root: string) => { let p = n.parentId; for (let i = 0; p && i < 12; i++) { if (p === root) return true; p = parentOf.get(p) ?? null; } return false; };
  const cols = grouped ? <colgroup>{grouped.widths.map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup> : null;
  const row = (n: OutlineNode) => (
    <tr key={n.id} data-node={n.id} {...item(n.itemKey)} className="group border-b border-bd-2 outline-none hover:bg-[var(--bg)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy">
      <td className="px-2.5 py-2.5" style={{ paddingLeft: 10 + n.depth * 26 }}>
        <span className="flex items-center gap-2">
          {hasKids.has(n.id)
            ? <button className="grid h-6 w-6 shrink-0 place-items-center rounded text-mut hover:bg-soft" aria-expanded={!folded.has(n.id)} aria-label={folded.has(n.id) ? t("common.expand") : t("common.collapse")} onClick={() => toggle(n.id)}>
                <Icon name={folded.has(n.id) ? "chevron-right" : "chevron-down"} size={16} />
              </button>
            : <span className="w-6 shrink-0" />}
          {n.label}
          {n.actions && <span className="ml-auto flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">{n.actions}</span>}
        </span>
      </td>
      {n.cells.map((c, i) => <td key={i} className="whitespace-nowrap px-2.5 py-2.5 text-t2">{c}</td>)}
    </tr>
  );
  const menuItem = "block w-full rounded-btn px-3 py-2 text-left text-[14.5px] hover:bg-soft";
  return (
    <>
    {branches && !branchesInHeader && (
      <div className="py-2">
        <Popover.Root>
          <Popover.Trigger className="flex h-9 items-center gap-1.5 rounded-btn border border-navy bg-white px-3 text-[14px] font-semibold text-navy hover:bg-sel">{branches.label}<Icon name="chevron-down" size={15} /></Popover.Trigger>
          <Popover.Portal><Popover.Content align="start" sideOffset={4} className="z-50 min-w-[200px] rounded-btn border border-bd bg-white p-1 shadow-pop">
            <Popover.Close asChild><button type="button" className={menuItem} onClick={() => setFolded(new Set())}>{branches.expand}</button></Popover.Close>
            <Popover.Close asChild><button type="button" className={menuItem} onClick={() => setFolded(new Set(top))}>{branches.collapse}</button></Popover.Close>
          </Popover.Content></Popover.Portal>
        </Popover.Root>
      </div>
    )}
    {grouped ? (
      <div className="flex flex-col gap-2.5 py-2" role="group" aria-label={label}>
        <table className="w-full table-fixed border-collapse text-[14.5px]" aria-label={label}>
          {cols}
          <thead>
        <tr>{headers.map((h, i) => i === 0 && branches && branchesInHeader ? (
          <th key={i} className="border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut">
            <span className="flex items-center gap-2">
              {(() => { const open = folded.size === 0; return (
                <button type="button" data-branches aria-label={open ? branches.collapse : branches.expand} title={open ? branches.collapse : branches.expand} onClick={() => setFolded(open ? new Set(top) : new Set())}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-navy hover:bg-sel"><Icon name={open ? "chevrons-up" : "chevrons-down"} size={16} /></button>); })()}
              {h}
            </span>
          </th>
        ) : <th key={i} className={`border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut ${i === 0 ? "pl-11" : ""}`}>{h}</th>)}</tr>
          </thead>
        </table>
        {nodes.filter((n) => n.depth === 0).map((g) => {
          const members = [g, ...nodes.filter((n) => n.id !== g.id && isUnder(n, g.id))];
          const holds = !!select?.value && members.some((n) => n.itemKey === select.value);
          return (
            <div key={g.id} data-group={g.id} className={`overflow-hidden rounded-box border bg-white ${holds ? "border-navy shadow-box" : "border-bd"}`}>
              <table className="w-full table-fixed border-collapse text-[14.5px]" aria-label={typeof g.label === "string" ? g.label : label}>
                {cols}
                <tbody className="[&>tr:last-child]:border-b-0">{members.filter((n) => !hidden.has(n.id)).map(row)}</tbody>
              </table>
            </div>
          );
        })}
      </div>
    ) : (
    <table className="w-full border-collapse text-[14.5px]" aria-label={label}>
      <thead>
        <tr>{headers.map((h, i) => i === 0 && branches && branchesInHeader ? (
          <th key={i} className="border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut">
            <span className="flex items-center gap-2">
              {(() => { const open = folded.size === 0; return (
                <button type="button" data-branches aria-label={open ? branches.collapse : branches.expand} title={open ? branches.collapse : branches.expand} onClick={() => setFolded(open ? new Set(top) : new Set())}
                  className="grid h-6 w-6 shrink-0 place-items-center rounded text-navy hover:bg-sel"><Icon name={open ? "chevrons-up" : "chevrons-down"} size={16} /></button>); })()}
              {h}
            </span>
          </th>
        ) : <th key={i} className={`border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut ${i === 0 ? "pl-11" : ""}`}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {nodes.filter((n) => !hidden.has(n.id)).map(row)}
      </tbody>
    </table>
    )}
    </>
  );
}
