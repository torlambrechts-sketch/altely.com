"use client";
import { useState } from "react";
import { cn } from "./cn";
import { useItemProps } from "./drawer/useItem";

export type KanbanColumn = { value: string; label: string; tone?: string };

/** The one board. Cards can be dragged between columns (onMove). */
export function KanbanBoard<C>({ columns, cards, column, cardKey, renderCard, onMove, label, itemKey }: {
  columns: KanbanColumn[]; cards: C[]; column: (c: C) => string; cardKey: (c: C) => string; renderCard: (c: C) => React.ReactNode; onMove?: (c: C, to: string) => void; label: string;
  /** When set, clicking a card opens that item in the drawer and highlights it. */
  itemKey?: (c: C) => string | null;
}) {
  const item = useItemProps();
  const [drag, setDrag] = useState<C | null>(null);
  const [over, setOver] = useState<string | null>(null);
  return (
    <div className="grid gap-3 pt-2" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0,1fr))` }} aria-label={label}>
      {columns.map((col) => {
        const list = cards.filter((c) => column(c) === col.value);
        return (
          <section key={col.value} data-column={col.value}
            onDragOver={(e) => { if (onMove) { e.preventDefault(); setOver(col.value); } }}
            onDragLeave={() => setOver(null)}
            onDrop={() => { if (drag && onMove && column(drag) !== col.value) onMove(drag, col.value); setDrag(null); setOver(null); }}
            className={cn("flex min-h-[200px] flex-col gap-2 rounded-box bg-[var(--bg)] p-2.5", over === col.value && "ring-2 ring-navy")}>
            <h3 className="m-0 flex items-center justify-between px-1 text-[13.5px] font-bold text-t2">
              <span className="flex items-center gap-2">{col.tone && <i className="h-2 w-2 rounded-full" style={{ background: `var(--st-${col.tone}-dot)` }} />}{col.label}</span>
              <span className="font-normal text-mut">{list.length}</span>
            </h3>
            {list.map((c) => (
              <article key={cardKey(c)} draggable={!!onMove} onDragStart={() => setDrag(c)} {...item(itemKey?.(c))} className="cursor-grab rounded-btn border border-bd bg-white p-3 shadow-box outline-none focus-visible:ring-2 focus-visible:ring-navy">
                {renderCard(c)}
              </article>
            ))}
          </section>
        );
      })}
    </div>
  );
}
