"use client";
import { useSyncExternalStore } from "react";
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

/** The navy overview box: one row of chart panels; double size adds a second row (prototype ovBox). Hidden when collapsed. */
export function OverviewBox({ boxKey, label, panels = [], more, children }: { boxKey: string; label: string; panels?: React.ReactNode[]; more?: React.ReactNode[]; children?: React.ReactNode }) {
  const o = useOverview(boxKey);
  if (o.min) return null;
  const big = o.big && !!more?.length;
  return (
    <section data-box={boxKey} data-size={big ? "double" : "normal"} aria-label={label} className="mb-5 rounded-box bg-navy px-5 py-4 text-white shadow-box">
      {children ?? <div className="grid gap-6" style={{ gridTemplateColumns: `repeat(${panels.length}, minmax(0,1fr))` }}>{panels}</div>}
      {big && <div className="mt-4 grid gap-6 border-t border-white/15 pt-4" style={{ gridTemplateColumns: `minmax(0,1.25fr) repeat(${more!.length - 1}, minmax(0,1fr))` }}>{more}</div>}
    </section>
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
