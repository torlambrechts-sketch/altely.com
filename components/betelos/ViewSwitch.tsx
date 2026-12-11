"use client";
import { cn } from "./cn";
import type { Option } from "./Field";

/**
 * The one view switch: segmented buttons with the navy outline, whatever the number of views.
 * `radio` makes it a form choice (a radio group, e.g. the key result's metric on its form) instead of tabs.
 */
export function ViewSwitch({ label, options, value, onChange, radio }: { label: string; options: Option[]; value: string; onChange: (v: string) => void; radio?: boolean }) {
  return (
    <div role={radio ? "radiogroup" : "tablist"} aria-label={label} className="inline-flex flex-wrap rounded-control border border-accent bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role={radio ? "radio" : "tab"}
          {...(radio ? { "aria-checked": o.value === value } : { "aria-selected": o.value === value })}
          onClick={() => onChange(o.value)}
          className={cn("h-8 rounded-control px-4 text-sm font-semibold", o.value === value ? "bg-accent text-on-accent" : "text-accent hover:bg-selected")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
