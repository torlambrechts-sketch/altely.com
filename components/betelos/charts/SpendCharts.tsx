"use client";
import { useState } from "react";
import { cn } from "../cn";

export type PlanActual = { key: string; label: string; plan: number; actual: number | null; title: string };

/** Plan then actual per period, side by side; an actual over plan turns red. Hover shows the period's figures. */
export function PlanActualBars({ rows, label, height = 170 }: { rows: PlanActual[]; label: string; height?: number }) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...rows.flatMap((r) => [r.plan, r.actual ?? 0]));
  const h = (v: number) => `${Math.max(2, (v / max) * 100)}%`;
  return (
    <figure role="img" aria-label={label} className="m-0 flex flex-col gap-1.5">
      <div className="relative grid items-end gap-2 border-b border-bd" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0,1fr))`, height }}>
        {rows.map((r) => {
          const over = r.actual != null && r.actual > r.plan * 1.1;
          return (
            <div key={r.key} data-month={r.key} title={r.title} onMouseEnter={() => setHover(r.key)} onMouseLeave={() => setHover(null)}
              className={cn("relative flex h-full items-end justify-center gap-[2px] rounded-t", hover === r.key && "bg-soft")}>
              <i className="block w-[30%] max-w-[20px] rounded-t-[4px]" style={{ height: h(r.plan), background: "var(--track)" }} />
              {r.actual != null && <i className="block w-[30%] max-w-[20px] rounded-t-[4px]" style={{ height: h(r.actual), background: over ? "var(--st-off-dot)" : "var(--cat-0)" }} />}
              {hover === r.key && <span role="tooltip" className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-btn bg-ink px-2 py-1 text-[12.5px] text-white shadow-pop">{r.title}</span>}
            </div>
          );
        })}
      </div>
      <div className="grid gap-2 text-center text-[12.5px] text-t2" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0,1fr))` }}>
        {rows.map((r) => <span key={r.key}>{r.label}</span>)}
      </div>
    </figure>
  );
}

/** A ring split by segment with the total in the middle; the legend rows pick a segment. */
export function HealthDonut({ segments, total, center, label, onPick }: { segments: { key: string; label: string; n: number; color: string }[]; total: number; center: string; label: string; onPick?: (key: string) => void }) {
  const r = 58, c = 2 * Math.PI * r, gap = segments.filter((s) => s.n).length > 1 ? 4 : 0;
  let at = 0;
  return (
    <div className="flex items-center gap-4">
      <svg width="132" height="132" viewBox="0 0 150 150" role="img" aria-label={label} className="shrink-0">
        <circle cx="75" cy="75" r={r} fill="none" stroke="var(--track)" strokeWidth="14" />
        {segments.filter((s) => s.n).map((s) => {
          const len = (s.n / Math.max(1, total)) * c;
          const el = <circle key={s.key} cx="75" cy="75" r={r} fill="none" stroke={s.color} strokeWidth="14" strokeDasharray={`${Math.max(0, len - gap)} ${c}`} strokeDashoffset={-at} transform="rotate(-90 75 75)" />;
          at += len;
          return el;
        })}
        <text x="75" y="76" textAnchor="middle" fontSize="28" fontWeight="700" fill="var(--ink)">{total}</text>
        <text x="75" y="98" textAnchor="middle" fontSize="13" fill="var(--t2)">{center}</text>
      </svg>
      <ul className="m-0 flex min-w-0 flex-1 list-none flex-col gap-1 p-0">
        {segments.map((s) => (
          <li key={s.key}>
            <button type="button" data-health={s.key} disabled={!onPick} onClick={() => onPick?.(s.key)} className="flex w-full items-center gap-2 rounded-btn px-1.5 py-1.5 text-left text-[14.5px] text-ink hover:bg-soft disabled:hover:bg-transparent">
              <i aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: s.color }} /><b className="w-5">{s.n}</b><span className="flex-1 whitespace-nowrap">{s.label}</span>{onPick && <span aria-hidden className="text-navy">→</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A small trend line (e.g. a key result's check-ins). */
export function Sparkline({ values, color, label, width = 110, height = 30 }: { values: number[]; color: string; label: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values), max = Math.max(...values), span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * (width - 4) + 2},${height - 3 - ((v - min) / span) * (height - 6)}`).join(" ");
  return <svg width={width} height={height} role="img" aria-label={label} className="shrink-0"><polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /></svg>;
}
