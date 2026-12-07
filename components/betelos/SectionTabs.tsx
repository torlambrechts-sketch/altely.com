"use client";
import { cn } from "./cn";

export type SectionTab = { value: string; label: string; badge?: string; alert?: boolean };

/** Tabs inside a box (Foundation sections). Disabled while editing. */
export function SectionTabs({ tabs, value, onChange, disabled = false, label }: { tabs: SectionTab[]; value: string; onChange: (v: string) => void; disabled?: boolean; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-btn bg-soft p-1">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={t.value === value} disabled={disabled && t.value !== value} onClick={() => onChange(t.value)}
          className={cn("h-8 rounded-md px-3 text-[14.5px] font-semibold text-t2 hover:text-navy disabled:opacity-40", t.value === value && "bg-navy text-white hover:text-white")}>
          {t.label}{t.badge && <span className={cn("ml-1", t.alert ? "font-semibold text-[var(--st-off-tx)]" : "font-normal opacity-80", t.alert && t.value === value && "text-white")}>· {t.badge}</span>}
        </button>
      ))}
    </div>
  );
}
