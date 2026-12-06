"use client";
import { cn } from "./cn";
import type { Option } from "./Field";

/** Segmented switch for up to 3 options (more than 3 → use a Select). */
export function ViewSwitch({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-btn border border-navy bg-white p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn("h-8 rounded-md px-3.5 text-[14.5px] font-semibold", o.value === value ? "bg-navy text-white" : "text-navy hover:bg-sel")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
