import { cn } from "./cn";

export type SummaryCell = { value: React.ReactNode; label: string; sub?: string; tone?: "ok" | "risk" | "off" };
const TONE = { ok: "on", risk: "risk", off: "off" } as const;

/** The summary strip (spec v16): one white box with 3–4 numbers in a row, divided by lines. It replaces the navy overview box. */
export function SummaryStrip({ label, items }: { label: string; items: SummaryCell[] }) {
  return (
    <section aria-label={label} data-summary-strip className="grid rounded-box border border-line bg-surface py-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
      {items.map((x) => (
        <div key={x.label} className={cn("px-6 [&:not(:last-child)]:border-r [&:not(:last-child)]:border-line-subtle")}>
          <div className="text-xl font-bold leading-tight text-fg" style={x.tone ? { color: `var(--st-${TONE[x.tone]}-tx)` } : undefined}>{x.value}</div>
          <div className="text-sm font-semibold text-fg-2">{x.label}</div>
          {x.sub && <div className="text-xs text-fg-muted">{x.sub}</div>}
        </div>
      ))}
    </section>
  );
}
