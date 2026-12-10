"use client";
import { useRef, useState } from "react";
import { useItemProps } from "./drawer/useItem";
import { span, dateAt, nudge } from "@/lib/domain/timeline";

export type TimelineBar = { due: string; tone: "on" | "risk" | "off" | "done" | "ns"; canMove: boolean };

/**
 * The one timeline: a row per item with a bar from the period start to its due date and a "today" line.
 * Drag the bar's end (or focus it and use ← →, Shift for a week, Enter to save) to move the due date.
 */
export function Timeline<R>({ label, rows, rowKey, range, bar, name, itemKey, onMove, handleLabel, todayLabel, ticks }: {
  label: string; rows: R[]; rowKey: (r: R) => string; range: { start: string; end: string };
  bar: (r: R) => TimelineBar; name: (r: R) => React.ReactNode; itemKey?: (r: R) => string | null;
  onMove: (r: R, due: string) => void; handleLabel: (r: R, due: string) => string; todayLabel: string;
  /** Labels under the track, e.g. months: [{ at: "2026-11-01", label: "Nov" }]. */ ticks: { at: string; label: string }[];
}) {
  const props = useItemProps();
  const today = new Date().toISOString().slice(0, 10);
  const pos = (d: string) => span(range.start, range.end, d).width;
  return (
    <div role="table" aria-label={label} className="flex flex-col" data-timeline>
      <div role="row" className="grid grid-cols-4 gap-4 border-b border-line px-6 py-2">
        <span role="columnheader" className="text-xs font-semibold text-fg-muted">{label}</span>
        <span role="columnheader" className="relative col-span-3 h-4 text-xs text-fg-muted">
          {ticks.map((x) => <span key={x.at} className="absolute top-0" style={{ left: `${pos(x.at)}%` }}>{x.label}</span>)}
        </span>
      </div>
      {rows.map((r) => <Row key={rowKey(r)} r={r} item={props(itemKey?.(r))} b={bar(r)} name={name(r)} range={range} today={today} todayLabel={todayLabel} onMove={onMove} handleLabel={handleLabel} />)}
    </div>
  );
}

function Row<R>({ r, item, b, name, range, today, todayLabel, onMove, handleLabel }: { r: R; item: object; b: TimelineBar; name: React.ReactNode; range: { start: string; end: string }; today: string; todayLabel: string; onMove: (r: R, due: string) => void; handleLabel: (r: R, due: string) => string }) {
  const track = useRef<HTMLSpanElement>(null);
  const [due, setDue] = useState<string | null>(null);
  const shown = due ?? b.due;
  const w = span(range.start, range.end, shown).width;
  const at = (x: number) => { const box = track.current!.getBoundingClientRect(); return dateAt(range.start, range.end, (x - box.left) / box.width); };
  const commit = () => { if (due && due !== b.due) onMove(r, due); setDue(null); };
  const inside = today >= range.start && today <= range.end;
  return (
    <div role="row" className="grid grid-cols-4 items-center gap-4 border-b border-line-subtle px-6 py-2" data-timeline-row {...item}>
      <span role="cell" className="min-w-0 text-sm">{name}</span>
      <span role="cell" ref={track} className="relative col-span-3 block h-6 rounded-control bg-page">
        {inside && <span aria-hidden title={todayLabel} className="absolute -top-1 -bottom-1 w-0.5 bg-accent" style={{ left: `${span(range.start, range.end, today).width}%` }} />}
        <span className="absolute inset-y-0 left-0 rounded-control" style={{ width: `${w}%`, background: `var(--st-${b.tone}-dot)` }} data-bar-due={shown} />
        {b.canMove && <button type="button" role="slider" aria-label={handleLabel(r, shown)} aria-valuetext={shown} aria-valuenow={w} aria-valuemin={0} aria-valuemax={100}
          className="absolute inset-y-0 -ml-2 w-4 cursor-ew-resize rounded-control border-2 border-surface bg-fg focus-visible:outline-2 focus-visible:outline-accent" style={{ left: `${w}%` }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setDue(at(e.clientX)); }}
          onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) setDue(at(e.clientX)); }}
          onPointerUp={commit}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (step) { e.preventDefault(); setDue(nudge(shown, step * (e.shiftKey ? 7 : 1), range.start, range.end)); }
            else if (e.key === "Enter") { e.preventDefault(); commit(); }
            else if (e.key === "Escape") setDue(null);
          }}
          onBlur={commit} />}
      </span>
    </div>
  );
}
