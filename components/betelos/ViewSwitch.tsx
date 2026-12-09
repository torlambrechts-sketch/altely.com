"use client";
import { cn } from "./cn";
import type { Option } from "./Field";

/** The one view switch: segmented buttons with the navy outline, whatever the number of views. */
export function ViewSwitch({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap rounded-control border border-accent bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn("h-8 rounded-control px-4 text-sm font-semibold", o.value === value ? "bg-accent text-on-accent" : "text-accent hover:bg-selected")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
