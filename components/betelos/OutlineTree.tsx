"use client";
import { useState } from "react";
import { Icon } from "./Icon";
import { useT } from "./Strings";
import { useItemProps } from "./drawer/useItem";

export type OutlineNode = { id: string; parentId: string | null; depth: number; label: React.ReactNode; cells: React.ReactNode[]; actions?: React.ReactNode; itemKey?: string };

/** Foldable tree table (Plan outline). Nodes come in display order with their depth. */
export function OutlineTree({ nodes, headers, label }: { nodes: OutlineNode[]; headers: string[]; label: string }) {
  const t = useT();
  const item = useItemProps();
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const hasKids = new Set(nodes.map((n) => n.parentId).filter(Boolean) as string[]);
  const hidden = new Set<string>();
  for (const n of nodes) if (n.parentId && (folded.has(n.parentId) || hidden.has(n.parentId))) hidden.add(n.id);
  const toggle = (id: string) => setFolded((f) => { const x = new Set(f); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  return (
    <table className="w-full border-collapse text-[14.5px]" aria-label={label}>
      <thead>
        <tr>{headers.map((h, i) => <th key={i} className={`border-b border-bd px-2.5 py-3 text-left text-[13.5px] font-semibold text-mut ${i === 0 ? "pl-11" : ""}`}>{h}</th>)}</tr>
      </thead>
      <tbody>
        {nodes.filter((n) => !hidden.has(n.id)).map((n) => (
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
        ))}
      </tbody>
    </table>
  );
}
