"use client";
import { createContext, useContext, useSyncExternalStore } from "react";
import { Icon } from "../Icon";
import { useApp, useT } from "../Strings";
import { setPref } from "@/lib/db/actions";
import { cn } from "../cn";

// Collapse and double size, shared by the header controls and the box, remembered per person (user_prefs box:<key>, box2:<key>).
type St = { min: boolean; big: boolean };
const store = new Map<string, St>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
let queue: Promise<void> = Promise.resolve();
function useOverview(key: string) {
  const { prefs, slug } = useApp();
  // The snapshot must be the same object between calls, so the first read is stored.
  const init = (): St => { if (!store.has(key)) store.set(key, { min: prefs[`box:${key}`] === "min", big: prefs[`box2:${key}`] === true }); return store.get(key)!; };
  const st = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, init, init);
  // Saves run one after another, so quick clicks cannot land out of order.
  const set = (next: St) => {
    const prev = store.get(key)!;
    store.set(key, next); emit();
    queue = queue.then(async () => {
      if (prev.min !== next.min) await setPref(slug, `box:${key}`, next.min ? "min" : "open");
      if (prev.big !== next.big) await setPref(slug, `box2:${key}`, next.big);
    }).catch(() => {});
  };
  return { ...st, toggleMin: () => set({ ...st, min: !st.min }), toggleBig: () => set({ min: false, big: !st.big }) };
}

/** Overview controls for the page heading: summary, hide/show and double size (prototype ovCtl). */
export function OverviewControls({ boxKey, summary, more = true }: { boxKey: string; summary: string; more?: boolean }) {
  const t = useT();
  const o = useOverview(boxKey);
  const btn = "grid h-9 w-9 place-items-center rounded-btn text-navy hover:bg-sel outline-none focus-visible:ring-2 focus-visible:ring-navy";
  return (
    <span className="flex items-center gap-2" data-overview-controls={boxKey}>
      <span className="text-[13.5px] text-t2" data-testid="overview-summary">{summary}</span>
      <button type="button" onClick={o.toggleMin} aria-expanded={!o.min} aria-label={t(o.min ? "ov.show" : "ov.hide")} title={t(o.min ? "ov.show" : "ov.hide")} className={btn}><Icon name={o.min ? "chevron-down" : "chevron-up"} size={18} /></button>
      {more && <button type="button" onClick={o.toggleBig} aria-pressed={o.big} aria-label={t(o.big ? "ov.normal" : "ov.double")} title={t(o.big ? "ov.normal" : "ov.double")} className={cn(btn, o.big && "bg-sel")}><Icon name={o.big ? "minimize" : "maximize"} size={17} /></button>}
    </span>
  );
}

const Big = createContext(false);

/** True when the overview box is at double size: lets custom overview content show its second row. */
export const useOverviewBig = () => useContext(Big);

/** The one navy overview box (prototype ovBox), always directly under the page heading; hidden when collapsed. Build its content from OverviewStats, OverviewRow and OverviewMore. */
export function OverviewBox({ boxKey, label, children }: { boxKey: string; label: string; children: React.ReactNode }) {
  const o = useOverview(boxKey);
  if (o.min) return null;
  return (
    <section data-box={boxKey} data-size={o.big ? "double" : "normal"} aria-label={label} className="mb-5 rounded-box bg-navy px-5 py-4 text-white shadow-box">
      <Big.Provider value={o.big}>{children}</Big.Provider>
    </section>
  );
}

/** A row of overview panels, equal width. */
export function OverviewRow({ children }: { children: React.ReactNode[] }) {
  return <div className="grid gap-6" style={{ gridTemplateColumns: `repeat(${children.length}, minmax(0,1fr))` }}>{children}</div>;
}

/** The second row, shown only at double size (prototype cbx2): more statistics, urgent tasks and key information. */
export function OverviewMore({ children }: { children: React.ReactNode[] }) {
  if (!useContext(Big)) return null;
  return <div className="mt-4 grid gap-6 border-t border-white/15 pt-4" style={{ gridTemplateColumns: `minmax(0,1.25fr) repeat(${children.length - 1}, minmax(0,1fr))` }}>{children}</div>;
}

/** The numbers row: big value, label underneath, dividers between (prototype o5s / ovStats). With onPick each number is a button. */
export function OverviewStats({ items, onPick, divider = false }: { items: { value: React.ReactNode; label: string; sub?: string; tone?: "off" | "risk" | "ok" }[]; onPick?: (i: number) => void; divider?: boolean }) {
  const TONE = { off: "var(--ov-off)", risk: "var(--ov-effort)", ok: "var(--ov-good)" } as const;
  const cell = "border-white/25 px-4 text-left first:pl-1 [&:not(:last-child)]:border-r";
  return (
    <div data-testid="overview-stats" className={cn("grid", divider && "mb-5 border-b border-white/20 pb-4")} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
      {items.map((x, i) => {
        const body = <><div className="text-[26px] font-bold leading-tight" style={{ color: x.tone ? TONE[x.tone] : undefined }}>{x.value}</div><div className="text-[13.5px] text-on-navy-2">{x.label}</div>{x.sub && <div className="mt-0.5 text-[12.5px] text-on-navy">{x.sub}</div>}</>;
        return onPick
          ? <button key={x.label} type="button" onClick={() => onPick(i)} className={cn(cell, "outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-white")}>{body}</button>
          : <div key={x.label} className={cell}>{body}</div>;
      })}
    </div>
  );
}

/** One panel: bold title, optional legend or count on the right, the chart, an optional footer line. */
export function OverviewPanel({ title, aside, footer, children }: { title: string; aside?: React.ReactNode; footer?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-3"><b className="text-[15px]">{title}</b>{aside && <span className="flex items-center gap-3 text-[12.5px] text-on-navy-2">{aside}</span>}</div>
      {children}
      {footer && <div className="text-[12.5px] text-on-navy-2">{footer}</div>}
    </div>
  );
}

/** Legend entry: swatch (dot or dashed line) and label. */
export const LegendItem = ({ color, label, dashed = false }: { color: string; label: string; dashed?: boolean }) => (
  <span className="inline-flex items-center gap-1.5">{dashed ? <i aria-hidden className="inline-block w-4 border-t-2 border-dashed" style={{ borderColor: color }} /> : <i aria-hidden className="h-2 w-2 rounded-full" style={{ background: color }} />}{label}</span>
);
