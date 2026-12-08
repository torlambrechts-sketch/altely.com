"use client";
import { useState } from "react";
import { monthsBetween, datePct, pctDays, shiftDate } from "@/lib/domain/map";
import { useT } from "./Strings";
import { useItemProps } from "./drawer/useItem";
import type { Status } from "@/lib/domain/enums";

const DOT: Record<Status, string> = { on_track: "on", at_risk: "risk", off_track: "off", completed: "done", not_started: "ns" };
export type TimelineRow = { id: string; depth: number; label: React.ReactNode; start?: string | null; due?: string | null; progress?: number; status?: Status; note?: string; group?: boolean; itemKey?: string;
  /** Milestones drawn as diamonds on the row. */
  marks?: { date: string; label: string }[];
  /** The approved plan, drawn as a dashed outline when it differs from the bar. */
  baseline?: { start: string | null; due: string | null };
  /** Proposed work: a striped bar. */
  striped?: boolean };

/** The one timeline: rows with a label and a bar from start to due, months across the top, today marked. */
export function Timeline({ rows, label, today: asOf, labelWidth = 340, head, onMove }: { rows: TimelineRow[]; label: string;
  /** When set, bars can be dragged to move (start and due) and their end dragged to change the due date. */
  onMove?: (id: string, start: string | null, due: string | null) => void;
  /** The as-of date (YYYY-MM-DD) for the Today line; defaults to now. */
  today?: string; labelWidth?: number;
  /** Header of the label column (defaults to "Item"). */
  head?: React.ReactNode }) {
  const t = useT();
  const item = useItemProps();
  const now = asOf ? new Date(`${asOf}T12:00:00`) : new Date();
  const months = monthsBetween(rows.filter((r) => r.start || r.due).map((r) => ({ start: r.start ?? null, due: r.due ?? null })), now);
  const today = datePct(now, months);
  const cols = { gridTemplateColumns: `${labelWidth}px 1fr` };
  const [drag, setDrag] = useState<{ id: string; mode: "move" | "end"; x0: number; w: number; dx: number } | null>(null);
  const grab = (r: TimelineRow, mode: "move" | "end") => (e: React.PointerEvent<HTMLElement>) => {
    if (!onMove || !r.due) return;
    e.stopPropagation(); e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id: r.id, mode, x0: e.clientX, w: (e.currentTarget.closest("[data-track]") as HTMLElement).getBoundingClientRect().width, dx: 0 });
  };
  const moveDrag = (e: React.PointerEvent) => drag && setDrag({ ...drag, dx: e.clientX - drag.x0 });
  const drop = (r: TimelineRow) => () => {
    if (!drag || !onMove || !r.due) return setDrag(null);
    const days = pctDays((drag.dx / drag.w) * 100, months);
    setDrag(null);
    if (!days) return;
    if (drag.mode === "move") onMove(r.id, r.start ? shiftDate(r.start, days) : null, shiftDate(r.due, days));
    else onMove(r.id, r.start ?? null, shiftDate(r.due, days));
  };
  return (
    <div role="table" aria-label={label} className="text-[14px]">
      <div role="row" className="grid border-b border-bd" style={cols}>
        <span role="columnheader" className="px-2.5 py-3 text-[13.5px] font-semibold text-mut">{head ?? t("plan.col.item")}</span>
        <span role="columnheader" className="relative flex min-w-0 overflow-hidden">
          {months.map((m) => <span key={m.toISOString()} className="min-w-0 flex-1 truncate border-l border-bd-2 px-1.5 py-3 text-[12px] font-bold uppercase tracking-[.06em] text-mut">{m.toLocaleDateString("en-GB", { month: "short", year: m.getMonth() === 0 || m === months[0] ? "numeric" : undefined })}</span>)}
        </span>
      </div>
      {rows.map((r) => {
        const s = r.start ? datePct(r.start, months) : r.due ? Math.max(0, datePct(r.due, months) - 3) : null;
        const e = r.due ? datePct(r.due, months) : null;
        return (
          <div role="row" key={r.id} data-row={r.id} {...item(r.itemKey)} style={{ ...cols, ...(item(r.itemKey) as { style?: React.CSSProperties }).style }} className={`grid border-b border-bd-2 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-navy ${r.group ? "bg-[var(--bg)]" : ""}`}>
            <span role="cell" className="flex items-center gap-2 px-2.5 py-2" style={{ paddingLeft: 10 + r.depth * 18 }}>{r.label}</span>
            <span role="cell" className="relative" data-track>
              {months.map((m, i) => <i key={i} className="absolute top-0 h-full border-l border-bd-2" style={{ left: `${(i / months.length) * 100}%` }} />)}
              <i className="absolute top-0 z-10 h-full w-0.5" style={{ left: `${today}%`, background: "var(--st-off-dot)" }} aria-hidden />
              {r.baseline?.start && r.baseline.due && (r.baseline.start !== r.start || r.baseline.due !== r.due) && (() => { const bs = datePct(r.baseline.start, months), be = datePct(r.baseline.due, months);
                return <span aria-hidden data-baseline className="absolute top-1/2 h-6 -translate-y-1/2 rounded border border-dashed border-t2" style={{ left: `${bs}%`, width: `${Math.max(1, be - bs)}%` }} />; })()}
              {s !== null && e !== null && (
                <span data-bar={r.id} onPointerDown={grab(r, "move")} onPointerMove={moveDrag} onPointerUp={drop(r)} onClick={onMove ? (ev) => ev.stopPropagation() : undefined}
                  className={`absolute top-1/2 flex h-4 -translate-y-1/2 items-center rounded ${onMove && r.due ? "cursor-grab touch-none active:cursor-grabbing" : ""}`} title={r.note}
                  style={{ left: `calc(${s}% + ${drag?.id === r.id && drag.mode === "move" ? drag.dx : 0}px)`, width: `calc(${Math.max(1.5, e - s)}% + ${drag?.id === r.id && drag.mode === "end" ? drag.dx : 0}px)`, background: r.striped ? `repeating-linear-gradient(135deg, var(--st-${DOT[r.status ?? "not_started"]}-bg) 0 4px, var(--white) 4px 8px)` : r.status ? `var(--st-${DOT[r.status]}-bg)` : "var(--track)", outline: r.status ? `1px solid var(--st-${DOT[r.status]}-dot)` : undefined }}>
                  {r.progress !== undefined && <span className="h-full rounded" style={{ width: `${r.progress}%`, background: r.status ? `var(--st-${DOT[r.status]}-dot)` : "var(--navy)" }} />}
                  {onMove && r.due && <i data-bar-end aria-hidden onPointerDown={grab(r, "end")} onPointerMove={(ev) => { ev.stopPropagation(); moveDrag(ev); }} onPointerUp={(ev) => { ev.stopPropagation(); drop(r)(); }} className="absolute -right-1 top-0 h-full w-2 cursor-ew-resize" />}
                </span>
              )}
              {(r.marks ?? []).map((m) => <i key={m.date + m.label} title={m.label} data-milestone={m.label} className="absolute top-1/2 z-10 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-ink bg-white" style={{ left: `${datePct(m.date, months)}%` }} />)}
              {r.note && e !== null && s !== null && (e > 75 && s > 25
                ? <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap pr-2 text-[12.5px] text-t2" style={{ right: `${100 - s}%` }}>{r.note}</span>
                : <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap pl-2 text-[12.5px] text-t2" style={{ left: `${e}%` }}>{r.note}</span>)}
            </span>
          </div>
        );
      })}
    </div>
  );
}
