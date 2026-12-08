"use client";
import { Icon } from "./Icon";
import { cn } from "./cn";

/** A row of purpose tiles ("I want to plan · Build and edit the strategy"): a segmented choice, the selected tile in navy (artifact PV1). */
export function PurposeTiles<V extends string>({ label, value, options, onChange }: {
  label: string; value: V; onChange: (v: V) => void;
  options: { value: V; title: string; sub: string; icon: string }[];
}) {
  return (
    <div role="tablist" aria-label={label} className="mb-4 grid gap-3" style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={on} data-purpose={o.value} onClick={() => onChange(o.value)}
            className={cn("flex items-center gap-3 rounded-box border px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-navy", on ? "border-navy bg-navy text-white" : "border-bd bg-white hover:border-ibd")}>
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-btn", on ? "bg-white/15 text-white" : "bg-soft text-navy")}><Icon name={o.icon} size={19} /></span>
            <span className="flex min-w-0 flex-col"><b className="text-[16px] font-semibold">{o.title}</b><span className={cn("text-[13.5px]", on ? "text-on-navy-2" : "text-t2")}>{o.sub}</span></span>
          </button>
        );
      })}
    </div>
  );
}
